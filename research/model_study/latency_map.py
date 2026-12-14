# Latency map from the tick collector (auto/tick_collect.mjs -> odds-data ticks/YYYY/MM/DD/*.jsonl.gz).
# For each Pinnacle move, how many minutes until each US book (as shown on SBR's board) moves the same way, by book x market (x hour).
# Usage: python3 research/model_study/latency_map.py [/tmp/od]   (needs `git worktree add -f /tmp/od origin/odds-data`, fresh pull)
# Definitions (chosen before any data was collected, Dec 14 2026):
#   Pinnacle move   = spreads/totals: Pinnacle's main line changes by >= 0.5 pt; moneyline: no-vig home prob changes by >= 2.0 pts.
#                     Consecutive moves of the same game/market within 10 min are merged (one event, direction of the net move).
#   Book followed   = the book's first change after the event in the SAME direction (line moves the same way; ML no-vig prob
#                     moves >= 1.0 pt the same way). Latency = minutes from Pinnacle's tick to the book's tick (3-min poll resolution; 5 min in the first test run).
#   Book led        = the book already moved the same way in the 30 min BEFORE Pinnacle's tick (Pinnacle following the book).
#   Censored        = book never followed before tip-off (counted in 'never').
# Added after AI critiques (Gemini Pro + Muse, Dec 14, before any data): events must be SUSTAINED (Pinnacle does not give back > 50%
#   of the move within 10 min) and a second follow definition 'half' = the book closes >= 50% of Pinnacle's move (same units), sustained
#   to its next tick >= 5 min later. Poll resolution is 3 min, so latencies < 3 min read as 'within the first poll'.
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
rows = []
pin = {key: g.sort_values('t') for key, g in T[T.src == 'pin'].groupby(['g', 'k'])}
for (sg, b, k), g in T[T.src == 'sbr'].groupby(['g', 'b', 'k']):
    if sg not in link or b in ('pinnacle',): continue
    pg, swap = link[sg]; P = pin.get((pg, k))
    if P is None or len(P) < 2: continue
    start = pd.Timestamp(meta[('sbr', sg)]['start']).timestamp()
    ps = [(t, state(k, v)) for t, v in zip(P.t, P.v)]
    bs = [(t, state(k, v, swap)) for t, v in zip(g.t, g.v)]
    # Pinnacle events
    ev, i = [], 1
    while i < len(ps):
        d = ps[i][1] - ps[i - 1][1]
        if abs(d) >= TH[k] - 1e-9:
            j = i
            while j + 1 < len(ps) and ps[j + 1][0] - ps[i][0] <= 600: j += 1
            dn = ps[j][1] - ps[i - 1][1]
            nxt = next((x for x in ps[j + 1:] if x[0] - ps[j][0] <= 600), None)
            held = nxt is None or (nxt[1] - ps[i - 1][1]) * np.sign(dn) >= 0.5 * abs(dn)
            if abs(dn) >= TH[k] - 1e-9 and held: ev.append((ps[i][0], np.sign(dn), ps[i - 1][1], ps[j][1]))
            i = j + 1
        else: i += 1
    for te, sgn, before, after in ev:
        if te >= start: continue
        prior = [x for x in bs if x[0] <= te]
        if not prior: continue
        b0 = prior[-1][1]
        led = any(x[0] > te - 1800 and x[0] <= te and (x[1] - b0_prev) * sgn >= FOL[k] - 1e-9
                  for b0_prev, x in zip([y[1] for y in bs[:-1]], bs[1:]))
        fol = next((x for x in bs if x[0] > te and x[0] < start and (x[1] - b0) * sgn >= FOL[k] - 1e-9), None)
        need = 0.5 * abs(after - before) if k == 'm' else max(0.5, 0.5 * abs(after - before))
        half = None
        for n_, x in enumerate(bs):
            if x[0] <= te or x[0] >= start or (x[1] - b0) * sgn < need - 1e-9: continue
            nx = bs[n_ + 1] if n_ + 1 < len(bs) else None
            if nx is None or nx[0] - x[0] >= 300 or (nx[1] - b0) * sgn >= need - 1e-9: half = x; break
        hr = pd.Timestamp(te, unit='s', tz='UTC').tz_convert('America/New_York').hour
        rows.append(dict(lg=meta[('sbr', sg)]['lg'], b=b, k=k, hour=hr, led=led, followed=fol is not None,
                         lat=(fol[0] - te) / 60 if fol else np.nan,
                         lat_half=(half[0] - te) / 60 if half else np.nan, mins_to_tip=(start - te) / 60))
R = pd.DataFrame(rows)
if R.empty: print('no Pinnacle move events yet'); sys.exit()
def s(g):
    lat = g.lat.dropna()
    return pd.Series(dict(n=len(g), led=g.led.mean(), never=1 - g.followed.mean(), w5=(g.lat <= 5.5).mean(), w15=(g.lat <= 15.5).mean(),
                          w60=(g.lat <= 60.5).mean(), med_lat=lat.median() if len(lat) else np.nan,
                          half15=(g.lat_half <= 15.5).mean(), half_med=g.lat_half.median()))
pd.set_option('display.width', 200)
print('\nLatency by book x market (all leagues):'); print(R.groupby(['b', 'k']).apply(s).round(2))
print('\nBy league x book:'); print(R.groupby(['lg', 'b']).apply(s).round(2))
R['hb'] = pd.cut(R.hour, [0, 11, 15, 19, 24], labels=['<11', '11-15', '15-19', '19+'], right=False)
print('\nBy hour band x book (ET):'); print(R.groupby(['hb', 'b']).apply(s).round(2))
