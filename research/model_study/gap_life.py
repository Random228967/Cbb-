# Z1 (Dec 15 2026): lifetime of AGREE-size gaps at DK / FanDuel / Fanatics, from the tick collector (odds-data ticks/).
# AGREE gap = book price >= 2% EV vs Pinnacle no-vig at the same moment AND >= 1% vs the median of the other US books (>= 3 books).
# Lines are translated as in hb.py (NCAAB/NBA spreads/totals, max 2 pts); NHL spreads/totals must be at the same line.
# Grid = collector passes (ticks clustered, > 60 s apart = new pass); values carried forward between changes; passes with no
# Pinnacle data in their chunk (outage) are dropped. Episode = consecutive qualifying passes; lifetime = last - first pass + 3 min.
# Censored = still open at the last pass before tip (or at the end of collector coverage).
# Also: CLV of each episode's first price vs Pinnacle's last pre-tip value (same translation).
# Usage: python3 research/model_study/gap_life.py [/tmp/od]
import sys, glob, gzip, json, re, os
import numpy as np, pandas as pd
sys.path.insert(0, os.path.dirname(__file__))
ROOT = sys.argv[1] if len(sys.argv) > 1 else '/tmp/od'
imp = lambda o: -o / (-o + 100) if o < 0 else 100 / (o + 100)
dec = lambda o: 1 + o / 100 if o > 0 else 1 + 100 / -o
SL = {'NCAAB': {'s': .033, 't': .026}, 'NBA': {'s': .030, 't': .022}}
TARGET = ['draftkings', 'fanduel', 'fanatics']
def norm(x):
    n = str(x or '').lower(); n = re.sub(r"['’.]", '', n).replace('&', ' and '); n = re.sub(r'[^a-z0-9 ]', ' ', n)
    n = re.sub(r'\b(saint|state|st)\b', 'st', n); return re.sub(r'\s+', ' ', n).strip()
def hit(a, b):
    x, y = norm(a), norm(b); return len(x) >= 3 and len(y) >= 3 and (x == y or x.startswith(y + ' ') or y.startswith(x + ' '))

meta, ticks, chunk_has_pin = {}, [], {}
for f in sorted(glob.glob(f'{ROOT}/ticks/*/*/*/*.jsonl.gz')):
    tt = []; npin = 0
    for l in gzip.open(f, 'rt'):
        try: o = json.loads(l)
        except Exception: continue
        if 'm' in o and 't' not in o: meta[(o['m'], o['g'])] = o; continue
        ticks.append((o['s'], o['g'], o['b'], o['k'], o['t'], tuple(o['v']))); tt.append(o['t']); npin += o['s'] == 'pin'
    if tt: chunk_has_pin[(min(tt), max(tt))] = npin > 0
T = pd.DataFrame(ticks, columns=['src', 'g', 'b', 'k', 't', 'v']).drop_duplicates(['src', 'g', 'b', 'k', 't']).sort_values('t')
# passes
ut = np.sort(T.t.unique()); starts = [ut[0]]
for a, b in zip(ut, ut[1:]):
    if b - a > 60: starts.append(b)
passes = np.array([s for s in starts if any(lo - 5 <= s <= hi + 5 and ok for (lo, hi), ok in chunk_has_pin.items())])
# pass index for each tick = last pass start <= t+30
T['p'] = np.searchsorted(passes, T.t.values + 30, side='right') - 1
pins = [m for (s, g), m in meta.items() if s == 'pin']; link = {}
for (s, g), m in meta.items():
    if s != 'sbr': continue
    t = pd.Timestamp(m['start'])
    for p in pins:
        if p['lg'] != m['lg'] or abs((pd.Timestamp(p['start']) - t).total_seconds()) > 12 * 3600: continue
        if hit(p['home'], m['home']) and hit(p['away'], m['away']): link[g] = (p['g'], False); break
        if hit(p['home'], m['away']) and hit(p['away'], m['home']): link[g] = (p['g'], True); break

def fair_first(v, k, L, lg):
    # v = (line, p1, p2) for s/t or (p1, p2) for m; returns no-vig P(first side) at line L
    if k == 'm': return imp(v[0]) / (imp(v[0]) + imp(v[1]))
    p = imp(v[1]) / (imp(v[1]) + imp(v[2])); d = L - v[0]
    if abs(d) < 1e-9: return p
    sl = SL.get(lg, {}).get(k)
    if sl is None or abs(d) > 2 + 1e-9: return None
    return p + sl * d if k == 's' else p - sl * d
def swapv(v, k):
    if k == 'm': return (v[1], v[0])
    if k == 's': return (-v[0], v[2], v[1])
    return v

eps = []
pinT = T[T.src == 'pin']; sbrT = T[T.src == 'sbr']
pin_series = {key: g for key, g in pinT.groupby(['g', 'k'])}
for (sg, k), G in sbrT.groupby(['g', 'k']):
    if sg not in link or k not in ('s', 't', 'm'): continue
    pg, swap = link[sg]; P = pin_series.get((pg, k))
    if P is None: continue
    m = meta[('sbr', sg)]; lg = m['lg']; tip = pd.Timestamp(m['start']).timestamp()
    # per-pass state (carry forward)
    pv = P.groupby('p').v.last()
    books = {b: g.groupby('p').v.last() for b, g in G.groupby('b') if b != 'pinnacle'}
    last_p = int(np.searchsorted(passes, tip - 60, side='right') - 1)
    first_p = min([pv.index.min()] + [s.index.min() for s in books.values()])
    cur = {}; curpin = None; open_ep = {}
    pin_close = None
    for i in range(int(first_p), last_p + 1):
        pin_moved = i in pv.index; moved = set()
        if i in pv.index: curpin = pv[i] if not swap else swapv(pv[i], k)
        for b, s in books.items():
            if i in s.index: cur[b] = s[i]; moved.add(b)
        if curpin is None: continue
        pin_close = curpin
        for B in TARGET:
            if B not in cur: continue
            e = cur[B]; L = e[0] if k != 'm' else 0
            p1 = fair_first(curpin, k, L, lg)
            others = [fair_first(v, k, L, lg) for b, v in cur.items() if b != B]
            others = [x for x in others if x is not None]
            for side in (0, 1):
                key = (B, side)
                q = False
                if p1 is not None and len(others) >= 3:
                    price = (e[1] if side == 0 else e[2]) if k != 'm' else (e[0] if side == 0 else e[1])
                    if -250 <= price <= 300:
                        P1 = p1 if side == 0 else 1 - p1; C1 = np.median(others); C1 = C1 if side == 0 else 1 - C1
                        evp = P1 * dec(price) - 1; evc = C1 * dec(price) - 1
                        q = evp >= .02 and evc >= .01 and evp <= .25
                if q and key not in open_ep:
                    open_ep[key] = dict(g=sg, lg=lg, k=k, book=B, side=side, p0=i, t0=passes[i], L=L, price=price, ev0=evp, evc0=evc, mins_to_tip=(tip - passes[i]) / 60)
                elif not q and key in open_ep:
                    ep = open_ep.pop(key); ep['p1'] = i - 1; ep['life'] = (passes[i] - ep['t0']) / 60; ep['cens'] = False; ep['why'] = ('book moved' if B in moved else '') + ('+' if B in moved and pin_moved else '') + ('pin moved' if pin_moved else '') or 'others moved'; eps.append(ep)
                elif q and key in open_ep and passes[i] - passes[i - 1] > 15 * 60:   # coverage gap: censor
                    pass
    for key, ep in open_ep.items():
        ep['p1'] = last_p; ep['life'] = (passes[last_p] - ep['t0']) / 60 + 3; ep['cens'] = True; ep['why'] = 'open at tip/end'; eps.append(ep)
    # CLV for this game's episodes
    for ep in eps:
        if ep['g'] == sg and ep['k'] == k and 'clv' not in ep and pin_close is not None:
            p1 = fair_first(pin_close, k, ep['L'], lg)
            ep['clv'] = ((p1 if ep['side'] == 0 else 1 - p1) * dec(ep['price']) - 1) if p1 is not None else np.nan
E = pd.DataFrame(eps)
print('passes', len(passes), 'linked games', len(link), 'episodes', len(E))
if E.empty: sys.exit()
# merge flicker: a gap that re-opens within 6 min of closing (same game/market/book/side) counts as one episode (SBR boards flicker)
E = E.sort_values('t0'); E['end'] = E.t0 + E.life * 60; rows = []
for key, g in E.groupby(['g', 'k', 'book', 'side']):
    cur = None
    for r in g.to_dict('records'):
        if cur and r['t0'] <= cur['end'] + 6 * 60: cur['end'] = max(cur['end'], r['end']); cur['cens'] = r['cens']; cur['why'] = r['why']; cur['flicker'] = cur.get('flicker', 0) + 1
        else:
            if cur: rows.append(cur)
            cur = dict(r)
    rows.append(cur)
E = pd.DataFrame(rows); E['life'] = (E.end - E.t0) / 60
print('after merging flicker:', len(E))
E = E[E.mins_to_tip >= 15]
print('episodes starting >= 15 min before tip:', len(E))
def km_median(x):
    # crude: median of lifetimes treating censored as observed (lower bound)
    return np.median(x)
for by in [['book'], ['lg'], ['k']]:
    g = E.groupby(by).agg(n=('life', 'size'), med_life=('life', 'median'), p25=('life', lambda x: np.percentile(x, 25)), p75=('life', lambda x: np.percentile(x, 75)),
                          share_le15=('life', lambda x: (x <= 15).mean()), cens=('cens', 'mean'), ev0=('ev0', 'mean'), clv=('clv', 'mean'))
    print(g.round(3).to_string()); print()
print('ALL: n', len(E), 'median life', E.life.median(), 'share <= 15 min', round((E.life <= 15).mean(), 3), 'censored', round(E.cens.mean(), 3), 'mean CLV', round(E.clv.mean(), 4))
# survival at delay d: share of episodes still open d minutes after start
print(E.why.value_counts().to_string())
for d in [3, 6, 9, 15, 30, 60]:
    print(f'still open after {d:>2} min: {(E.life > d).mean():.2f}')
E.to_csv('/tmp/gap_episodes.csv', index=False)
