# Build a bet-candidate dataset from SBR history (per-book open/close lines + final scores).
# Same pricing as the live scanner: fair = median no-vig of the OTHER books at the open (basketball lines translated, max 3 pts).
# One row per (game, market, side, book in DK/FD/Fanatics) with features known at the open, plus outcomes (result, CLV).
import gzip, json, glob, sys
import numpy as np, pandas as pd

ROOT = sys.argv[1]
MINE = ['draftkings', 'fanduel', 'fanatics']
CFG = {'NCAAB': {'s': (0.033, 3), 't': (0.026, 3)}, 'NBA': {'s': (0.030, 3), 't': (0.022, 3)}, 'NHL': {'s': (0, 0), 't': (0, 0)}}
imp = lambda o: -o / (-o + 100) if o < 0 else 100 / (o + 100)
dec = lambda o: 1 + o / 100 if o > 0 else 1 + 100 / -o
ok = lambda o: o is not None and isinstance(o, (int, float)) and 100 <= abs(o) <= 2000

def entries(g, key, mk):
    out = {}
    for b, B in g['books'].items():
        e = B.get(key)
        if not e: continue
        if mk == 's':
            if e.get('hs') is None or not ok(e.get('hp')) or not ok(e.get('ap')): continue
            out[b] = (e['hs'], e['hp'], e['ap'])
        elif mk == 't':
            if e.get('t') is None or not ok(e.get('op')) or not ok(e.get('up')): continue
            out[b] = (e['t'], e['op'], e['up'])
        else:
            if not ok(e.get('hp')) or not ok(e.get('ap')) or e.get('dp'): continue
            out[b] = (None, e['hp'], e['ap'])
    return out

def fair_home(cfg, mk, ents, L, skip, minn):
    v = []
    for b, e in ents.items():
        if b == skip: continue
        p = imp(e[1]) / (imp(e[1]) + imp(e[2]))
        if mk == 'm': v.append(p); continue
        slope, mx = cfg[mk]
        d = L - e[0]
        if abs(d) > mx + 1e-9: continue
        v.append(p + slope * d if mk == 's' else p - slope * d)
    if len(v) < minn: return None
    return float(np.median(v)), float(np.std(v)), len(v)

def result(mk, side, line, g):
    hs, as_ = g['hs'], g['as']
    if hs is None or as_ is None: return None
    if mk == 'm': m = hs - as_; r = (m > 0) if side == 'home' else (m < 0); return 1.0 if r else 0.0
    if mk == 's':
        m = (hs - as_ + line) if side == 'home' else (as_ - hs + line)
    else:
        m = (hs + as_ - line) if side == 'over' else (line - hs - as_)
    return 1.0 if m > 0 else 0.5 if m == 0 else 0.0

rows = []
seen = set()
files = []
for lg, slug in [('NCAAB', 'ncaa-basketball'), ('NBA', 'nba-basketball'), ('NHL', 'nhl-hockey')]:
    files += [(f, lg) for f in sorted(glob.glob(f'{ROOT}/sbr2/{slug}/*.gz'))]
files += [(f, 'NCAAB') for f in sorted(glob.glob(f'{ROOT}/sbr/*.gz'))]
for f, lg in files:
    cfg = CFG[lg]
    for line in gzip.open(f, 'rt'):
        g = json.loads(line)
        if g.get('status') != 'Final' or g.get('hs') is None: continue
        gk = (lg, g['start'][:10], g['home'], g['away'])
        if gk in seen and '/sbr2/' not in f: continue
        seen.add(gk)
        for mk, ko, kc in [('s', 'so', 'sc'), ('t', 'to', 'tc'), ('m', 'mo', 'mc')]:
            eo, ec = entries(g, ko, mk), entries(g, kc, mk)
            if len(eo) < 5: continue
            for b in MINE:
                if b not in eo: continue
                e = eo[b]
                L = e[0]
                f0 = fair_home(cfg, mk, eo, L, b, 4)
                if not f0: continue
                ph, sd, n = f0
                lines_o = [x[0] for k, x in eo.items() if k != b] if mk != 'm' else [0]
                gap = abs(L - float(np.median(lines_o))) if mk != 'm' else 0.0
                fc = fair_home(cfg, mk, ec, L, None, 3) if ec else None
                own_hold = imp(e[1]) + imp(e[2]) - 1
                for side in (['home', 'away'] if mk != 't' else ['over', 'under']):
                    first = side in ('home', 'over')
                    price = e[1] if first else e[2]
                    p = ph if first else 1 - ph
                    if mk == 'm' and not (-250 <= price <= 250): continue
                    if mk != 'm' and not (-250 <= price <= 250): continue
                    ev = p * dec(price) - 1
                    if ev < 0.0: continue
                    bline = (L if side == 'home' else -L) if mk == 's' else L
                    r = result(mk, side, bline if mk != 'm' else None, g)
                    if r is None: continue
                    pc = None
                    if fc: pc = fc[0] if first else 1 - fc[0]
                    # best price among all books for this side at the same line
                    best = max(((x[1] if first else x[2]) for k, x in eo.items() if (mk == 'm' or x[0] == L)), default=price)
                    rows.append(dict(lg=lg, mk=mk, book=b, side=side, start=g['start'], day=g['day'], gid=g['gid'], home=g['home'], away=g['away'],
                        price=price, dec=dec(price), p=p, ev=ev, sd=sd, n=n, gap=gap, line=bline if mk != 'm' else np.nan,
                        hold=own_hold, is_best=int(price >= best), res=r,
                        pnl=(dec(price) - 1) if r == 1 else (-1.0 if r == 0 else 0.0),
                        clv=(pc * dec(price) - 1) if pc is not None else np.nan, pc=pc))
df = pd.DataFrame(rows)
df['start'] = pd.to_datetime(df['start'], utc=True)
df.to_pickle('/tmp/model/cands.pkl')
print(len(df), df.groupby(['lg', 'mk']).size().to_dict())
