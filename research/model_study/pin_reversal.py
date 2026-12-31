# Dec 31 2026, PR1 (rule in EXPLORATION_LOG.md): do Pinnacle basketball moves partly go back before tip? Free tick archive. Usage: python3 research/model_study/pin_reversal.py [/tmp/od]
import sys, glob, gzip, json, bisect, collections, numpy as np
from datetime import datetime
ROOT = sys.argv[1] if len(sys.argv) > 1 else '/tmp/od'
imp = lambda o: -o / (-o + 100) if o < 0 else 100 / (o + 100)
ts = lambda x: x / 1000 if isinstance(x, (int, float)) and x > 1e11 else float(x) if isinstance(x, (int, float)) else datetime.fromisoformat(x.replace('Z', '+00:00')).timestamp()
meta, T = {}, collections.defaultdict(dict)
for f in sorted(glob.glob(f'{ROOT}/ticks/*/*/*/*.jsonl.gz')):
    for l in gzip.open(f, 'rt'):
        try: o = json.loads(l)
        except Exception: continue
        if 'm' in o and 't' not in o:
            if o['m'] == 'pin': meta[o['g']] = o
        elif o.get('s') == 'pin' and o.get('k') in ('s', 't'): T[(o['g'], o['k'])][ts(o['t'])] = o['v']
def eff(k, v):
    p = imp(v[1]) / (imp(v[1]) + imp(v[2])); return v[0] - (p - .5) / .03 if k == 's' else v[0] + (p - .5) / .022
END = max(t for d in T.values() for t in d)   # games not started yet have no closing number
R = []
for (g, k), d in T.items():
    m = meta.get(g)
    if not m or m['lg'] not in ('NBA', 'NCAAB'): continue
    tip = ts(m['start'])
    if tip > END: continue
    s = sorted((t, eff(k, v)) for t, v in d.items() if t < tip and v and all(x is not None for x in v[:3])); t_ = [x[0] for x in s]
    at = lambda t: s[bisect.bisect_right(t_, t) - 1][1] if t_ and t_[0] <= t else None
    for t, e in s:
        if tip - t < 3600: break
        b = at(t - 1800)
        if b is None or not .75 <= abs(e - b) <= 10: continue
        sg = 1 if e > b else -1; R.append(dict(g=g, k=k, lg=m['lg'], day=m['start'][:10], mv=abs(e - b), back=sg * (s[-1][1] - at(t + 300)), h=(tip - t) / 3600)); break
def show(lab, r):
    G = collections.defaultdict(list); [G[x['g']].append(x['back']) for x in r]
    if len(G) < 5: print(lab, 'n', len(r)); return
    a = np.array([np.mean(v) for v in G.values()]); se = a.std(ddof=1) / len(a) ** .5; mv = np.mean([x['mv'] for x in r])
    print(f'{lab:26s} n={len(r):4d} games={len(G):4d} move {mv:.2f} later {a.mean():+.2f} [{a.mean()-1.645*se:+.2f},{a.mean()+1.645*se:+.2f}] = {100*a.mean()/mv:+.0f}% of the move | median h {np.median([x["h"] for x in r]):.1f}')
print('games', len(meta), 'days', min(x['day'] for x in R), max(x['day'] for x in R))
A, B = [x for x in R if x['day'] <= '2026-12-23'], [x for x in R if x['day'] > '2026-12-23']
show('to Dec 23', A); show('Dec 24 on', B)
for lg in ('NBA', 'NCAAB'):
    for k in 'st': show(f'{lg} {k}', [x for x in R if x['lg'] == lg and x['k'] == k])
