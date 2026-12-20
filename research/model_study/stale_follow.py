# Dec 20 2026: I1 stale-follow + I3 follow-the-leader tests on the tick archive (pre-registered in EXPLORATION_LOG.md).
# Usage: python3 research/model_study/stale_follow.py [/tmp/od]
import sys, glob, gzip, json, re, collections
import pandas as pd, numpy as np
ROOT = sys.argv[1] if len(sys.argv) > 1 else '/tmp/od'
imp = lambda o: -o / (-o + 100) if o < 0 else 100 / (o + 100)
def norm(x):
    n = str(x or '').lower(); n = re.sub(r"['’.]", '', n).replace('&', ' and '); n = re.sub(r'[^a-z0-9 ]', ' ', n)
    n = re.sub(r'\b(saint|state|st)\b', 'st', n); return re.sub(r'\s+', ' ', n).strip()
def hit(a, b):
    x, y = norm(a), norm(b); return len(x) >= 3 and len(y) >= 3 and (x == y or x.startswith(y + ' ') or y.startswith(x + ' '))
meta, ticks = {}, []
for f in sorted(glob.glob(f'{ROOT}/ticks/*/*/*/*.jsonl.gz')):
    for l in gzip.open(f, 'rt'):
        try: o = json.loads(l)
        except Exception: continue
        if 'm' in o and 't' not in o: meta[(o['m'], o['g'])] = o
        else: ticks.append((o['s'], o['g'], o['b'], o['k'], o['t'], o['v']))
T = pd.DataFrame(ticks, columns=['src', 'g', 'b', 'k', 't', 'v']).drop_duplicates(['src', 'g', 'b', 'k', 't'])
print('ticks', len(T), 'games', len(meta), 'days', len(glob.glob(f'{ROOT}/ticks/*/*/*')))
if T.empty: sys.exit()
# match SBR games to Pinnacle games (both names + start within 12 h; Pinnacle may list home/away swapped)
pins = [m for (s, g), m in meta.items() if s == 'pin']; link = {}
for (s, g), m in meta.items():
    if s != 'sbr': continue
    t = pd.Timestamp(m['start'])
    for p in pins:
        if p['lg'] != m['lg'] or abs((pd.Timestamp(p['start']) - t).total_seconds()) > 12 * 3600: continue
        if hit(p['home'], m['home']) and hit(p['away'], m['away']): link[g] = (p['g'], False); break
        if hit(p['home'], m['away']) and hit(p['away'], m['home']): link[g] = (p['g'], True); break
print('SBR games matched to Pinnacle:', len(link), 'of', sum(1 for (s, _) in meta if s == 'sbr'))
def state(k, v, swap=False):
    # direction-comparable number: spreads = home line (lower = home stronger); totals = total; ML = no-vig home prob
    if k == 'm':
        p = imp(v[0]) / (imp(v[0]) + imp(v[1])); return 1 - p if swap else p
    if k == 's': return -v[0] if swap else v[0]
    return v[0]
TH = {'s': 0.5, 't': 0.5, 'm': 0.02}; FOL = {'s': 0.5, 't': 0.5, 'm': 0.01}
dec = lambda o: 1 + (o / 100 if o > 0 else 100 / -o)
SLOPE = {'s': 0.03, 't': 0.022}
pin = {key: g.sort_values('t') for key, g in T[T.src == 'pin'].groupby(['g', 'k'])}
sbr = {key: g.sort_values('t') for key, g in T[T.src == 'sbr'].groupby(['g', 'k'])}
def events(seq, th=0.5):
    ev, i = [], 1
    while i < len(seq):
        d = seq[i][1] - seq[i - 1][1]
        if abs(d) >= th - 1e-9:
            j = i
            while j + 1 < len(seq) and seq[j + 1][0] - seq[i][0] <= 600: j += 1
            dn = seq[j][1] - seq[i - 1][1]
            nxt = next((x for x in seq[j + 1:] if x[0] - seq[j][0] <= 600), None)
            held = nxt is None or (nxt[1] - seq[i - 1][1]) * np.sign(dn) >= 0.5 * abs(dn)
            if abs(dn) >= th - 1e-9 and held: ev.append((seq[i][0], np.sign(dn), seq[i - 1][1], seq[j][1]))
            i = j + 1
        else: i += 1
    return ev
def last_before(seq, t):
    r = None
    for x in seq:
        if x[0] <= t: r = x
        else: break
    return r
def side_price(k, v, sgn, swap):
    # price of the side we bet, in Pinnacle orientation. spreads: sgn<0 -> home; totals: sgn>0 -> over
    if k == 't': return v[1] if sgn > 0 else v[2]
    home = v[2] if swap else v[1]; away = v[1] if swap else v[2]
    return home if sgn < 0 else away
def ev_vs_close(k, sgn, Lb, price, Pc):
    Lc, ph, pa = Pc[1][0], Pc[1][1], Pc[1][2]
    nv = imp(ph) / (imp(ph) + imp(pa))
    if k == 't': p = nv if sgn > 0 else 1 - nv
    else: p = nv if sgn < 0 else 1 - nv
    pts = sgn * (Lc - Lb)
    return pts, (p + SLOPE[k] * pts) * dec(price) - 1
rows1, rows3 = [], []
for sg, (pg, swap) in link.items():
    lg = meta[('sbr', sg)]['lg']
    if lg not in ('NCAAB', 'NBA'): continue
    start = pd.Timestamp(meta[('sbr', sg)]['start']).timestamp()
    for k in ('s', 't'):
        P, S = pin.get((pg, k)), sbr.get((sg, k))
        if P is None or S is None or len(P) < 2: continue
        P = P[P.t < start]
        if len(P) < 2: continue
        ps = [(t, state(k, v), v) for t, v in zip(P.t, P.v)]
        Pc = (ps[-1][0], ps[-1][2] if not (k == 's' and False) else ps[-1][2])
        Lc_state = ps[-1][1]
        books = {b: [(t, state(k, v, swap), v) for t, v in zip(g.t, g.v)] for b, g in S.groupby('b')}
        # ---- I1: Pinnacle moves
        for te, sgn, before, after in events([(a, b_) for a, b_, _ in ps]):
            tb = te + 360
            if start - tb < 1800: continue
            moved = {}
            for b, bs in books.items():
                pre = last_before(bs, te); now = last_before(bs, tb)
                if pre is None or now is None: continue
                moved[b] = (now[1] - pre[1]) * sgn >= 0.5 - 1e-9
            for b, bs in books.items():
                pre = last_before(bs, te); now = last_before(bs, tb)
                if pre is None or now is None or abs(now[1] - pre[1]) > 1e-9: continue
                if sgn * (after - now[1]) < 0.5 - 1e-9: continue
                Lb = now[1]
                price = side_price(k, now[2], sgn, swap)
                # Pinnacle close in state units: Lc = Lc_state (spreads state=home line, Pinnacle not swapped)
                pts = sgn * (Lc_state - Lb)
                v = ps[-1][2]; nv = imp(v[1]) / (imp(v[1]) + imp(v[2]))
                p = (nv if sgn > 0 else 1 - nv) if k == 't' else (nv if sgn < 0 else 1 - nv)
                ev = (p + SLOPE[k] * pts) * dec(price) - 1
                cons = any(m for bb, m in moved.items() if bb != b)
                rows1.append(dict(t=te, lg=lg, k=k, b=b, sgn=sgn, mv=abs(after - before), pts=pts, ev=ev, price=price, cons=cons, g=sg))
        # ---- I3: Caesars moves Pinnacle has not matched within 6 min
        cz = books.get('caesars')
        if cz and len(cz) >= 2:
            for te, sgn, before, after in events([(a, b_) for a, b_, _ in cz]):
                tb = te + 360
                if start - tb < 1800: continue
                p0 = last_before(ps, te); p1 = last_before(ps, tb)
                if p0 is None or p1 is None or (p1[1] - p0[1]) * sgn >= 0.5 - 1e-9: continue
                toward = (Lc_state - p1[1]) * sgn >= 0.5 - 1e-9
                for b in ('draftkings', 'fanduel'):
                    bs = books.get(b); pre = last_before(bs, te) if bs else None; now = last_before(bs, tb) if bs else None
                    ok = pre is not None and now is not None and abs(now[1] - pre[1]) < 1e-9 and sgn * (after - now[1]) >= 0.5 - 1e-9
                    if not ok: continue
                    price = side_price(k, now[2], sgn, swap); pts = sgn * (Lc_state - now[1])
                    v = ps[-1][2]; nv = imp(v[1]) / (imp(v[1]) + imp(v[2]))
                    p = (nv if sgn > 0 else 1 - nv) if k == 't' else (nv if sgn < 0 else 1 - nv)
                    rows3.append(dict(t=te, lg=lg, k=k, b=b, toward=toward, pts=pts, ev=(p + SLOPE[k] * pts) * dec(price) - 1, g=sg))
                rows3.append(dict(t=te, lg=lg, k=k, b='_event', toward=toward, pts=np.nan, ev=np.nan, g=sg))
        # base rate for I3: Pinnacle close vs Pinnacle line at random 6-min marks -> fraction where close ends >=0.5 away in a random direction
        for x in ps[::5]:
            if start - x[0] < 1800: continue
            rows3.append(dict(t=x[0], lg=lg, k=k, b='_base', toward=abs(Lc_state - x[1]) >= 0.5 - 1e-9, pts=np.nan, ev=np.nan, g=sg))
def summ(D, name):
    if D.empty: print(name, 'n=0'); return
    D = D.sort_values('t'); cut = D.t.quantile(0.7)
    for lab, X in (('all', D), ('train', D[D.t <= cut]), ('holdout', D[D.t > cut])):
        se = X.ev.std() / max(1, np.sqrt(len(X))) if len(X) > 1 else np.nan
        print(f'  {name:28s} {lab:8s} n={len(X):4d} games={X.g.nunique():4d} pts {X.pts.mean():+.2f} beat close {(X.pts > 0).mean():.0%} '
              f'tie {(X.pts == 0).mean():.0%} EV {X.ev.mean():+.2%} ±{1.645 * se:.2%}')
A = pd.DataFrame(rows1)
print('\n=== I1 STALE-FOLLOW ===  rows', len(A))
if len(A):
    for b, X in A.groupby('b'): summ(X, f'book {b}')
    DF = A[A.b.isin(['draftkings', 'fanduel'])]
    summ(DF, 'DK+FD (TEST)'); summ(DF[DF.cons], 'DK+FD consensus (I1b TEST)'); summ(DF[~DF.cons], 'DK+FD Pinnacle alone')
    for lg, X in DF.groupby('lg'): summ(X, f'DK+FD {lg}')
    for k, X in DF.groupby('k'): summ(X, f'DK+FD mk {k}')
    # one row per game x market (dedupe correlated repeats)
    summ(DF.sort_values('t').drop_duplicates(['g', 'k', 'b']), 'DK+FD first per game')
B = pd.DataFrame(rows3)
print('\n=== I3 FOLLOW-THE-LEADER (Caesars) ===')
if len(B):
    ev3 = B[B.b == '_event']; base = B[B.b == '_base']
    print(f'  Caesars-led events n={len(ev3)}: Pinnacle close >=0.5 toward = {ev3.toward.mean():.0%}; base (|close - line| >= 0.5 at random marks) = {base.toward.mean():.0%} (n={len(base)}; toward-only base ~ half of that)')
    cut = ev3.t.quantile(0.7) if len(ev3) else 0
    print(f'   train {ev3[ev3.t <= cut].toward.mean():.0%} (n={(ev3.t <= cut).sum()}) holdout {ev3[ev3.t > cut].toward.mean():.0%} (n={(ev3.t > cut).sum()})')
    summ(B[B.b.isin(['draftkings', 'fanduel'])], 'DK/FD stale after Caesars')
