# Dec 31 2026, DK1 (rule in EXPLORATION_LOG.md): when DraftKings / FanDuel and Pinnacle disagree on a men's college total, who moves? Free ticks. Usage: python3 research/model_study/dk_vs_fd_totals.py [/tmp/od]
import sys, glob, gzip, json, bisect, collections, re, numpy as np, pandas as pd
ROOT = sys.argv[1] if len(sys.argv) > 1 else '/tmp/od'; SL = .026
imp = lambda o: -o / (-o + 100) if o < 0 else 100 / (o + 100)
dec = lambda o: 1 + o / 100 if o > 0 else 1 + 100 / -o
ts = lambda s: pd.Timestamp(s).timestamp()
def norm(x):
    n = str(x or '').lower(); n = re.sub(r"['’.]", '', n).replace('&', ' and '); n = re.sub(r'[^a-z0-9 ]', ' ', n)
    n = re.sub(r'\b(saint|state|st)\b', 'st', n); return re.sub(r'\s+', ' ', n).strip()
def hit(a, b): x, y = norm(a), norm(b); return len(x) >= 3 and len(y) >= 3 and (x == y or x.startswith(y + ' ') or y.startswith(x + ' '))
meta, T = {}, collections.defaultdict(dict)
for f in sorted(glob.glob(f'{ROOT}/ticks/*/*/*/*.jsonl.gz')):
    for l in gzip.open(f, 'rt'):
        try: o = json.loads(l)
        except Exception: continue
        if 'm' in o and 't' not in o:
            if o['lg'] == 'NCAAB': meta[(o['m'], o['g'])] = o
        elif o.get('k') == 't' and o['b'] in ('pinnacle', 'draftkings', 'fanduel') and o['v'] and None not in o['v'][:3]: T[(o['s'], o['g'], o['b'])][o['t']] = o['v'][:3]
END = max(max(d) for d in T.values()); pins = [m for (s, _), m in meta.items() if s == 'pin']
R = []
for (s, g), m in meta.items():
    if s != 'sbr': continue
    tip = ts(m['start'])
    if tip > END: continue
    P = next((p for p in pins if abs(ts(p['start']) - tip) < 12 * 3600 and ((hit(p['home'], m['home']) and hit(p['away'], m['away'])) or (hit(p['home'], m['away']) and hit(p['away'], m['home'])))), None)
    if not P or ('pin', P['g'], 'pinnacle') not in T: continue
    tip = min(tip, ts(P['start'])); pt = sorted(x for x in T[('pin', P['g'], 'pinnacle')].items() if x[0] < tip)
    if not pt: continue
    at = lambda q, t: (lambda i: q[i][1] if i >= 0 else None)(bisect.bisect_right([x[0] for x in q], t) - 1)
    def val(b, p, sd):   # value of side sd (1 over, 2 under) at book quote b against Pinnacle quote p
        po = imp(p[1]) / (imp(p[1]) + imp(p[2])) - SL * (b[0] - p[0]); return (po if sd == 1 else 1 - po) * dec(b[sd]) - 1
    eff = lambda v: v[0] + (imp(v[1]) / (imp(v[1]) + imp(v[2])) - .5) / SL
    for bk in ('draftkings', 'fanduel'):
        bt = sorted(x for x in T.get(('sbr', g, bk), {}).items() if x[0] < tip)
        for t in sorted({x[0] for x in bt} | {x[0] for x in pt}):
            if tip - t < 600 or not bt or t < bt[0][0] or t < pt[0][0]: continue
            b, p, b2, p2 = at(bt, t), at(pt, t), at(bt, t + 90), at(pt, t + 90)
            if abs(b[0] - p[0]) > 2 or abs(b2[0] - p2[0]) > 2: continue
            sd = max((1, 2), key=lambda x: val(b2, p2, x))
            if val(b, p, sd) < .025 or val(b2, p2, sd) < .025: continue
            sg = 1 if eff(b2) > eff(p2) else -1; pc, bc = pt[-1][1], bt[-1][1]
            R.append(dict(g=g, bk=bk, ev=val(b2, p2, sd), gap=abs(eff(b2) - eff(p2)), pin=sg * (eff(pc) - eff(p2)), book=-sg * (eff(bc) - eff(b2)), h=(tip - t) / 3600, clv=val(b2, pc, sd) if abs(b2[0] - pc[0]) <= 6 else None)); break
D = pd.DataFrame(R); rng = np.random.default_rng(1)
def ci(x): x = np.array(x, float); s = x.std(ddof=1) / len(x) ** .5; return f'{x.mean():+.3f} [{x.mean()-1.645*s:+.3f},{x.mean()+1.645*s:+.3f}]'
for bk, d in D.groupby('bk'): print(f'{bk:11s} n={len(d)} hours before tip {d.h.median():.1f} | gap {d.gap.mean():.2f} pts | Pinnacle toward book {ci(d.pin)} | book toward Pinnacle {ci(d.book)} | value at close {ci(d.clv.dropna())}')
B = ('pin', 'book', 'clv')
W = {c: D.pivot_table(index='g', columns='bk', values=c) for c in B}
for c, w in W.items():
    a, b = w['draftkings'].to_numpy(), w['fanduel'].to_numpy(); v = []
    for _ in range(4000): i = rng.integers(0, len(w), len(w)); v.append(np.nanmean(a[i]) - np.nanmean(b[i]))
    print(f'DraftKings minus FanDuel, {c}: {np.nanmean(a)-np.nanmean(b):+.3f} [{np.quantile(v,.05):+.3f},{np.quantile(v,.95):+.3f}]')
D['band'] = np.where(D.ev >= .04, '4%+', '2.5-4%')
for (bk, b), d in D.groupby(['bk', 'band']): print(f'  {bk:11s} {b:7s} n={len(d)} value at close {ci(d.clv.dropna())}')
