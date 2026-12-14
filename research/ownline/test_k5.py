# K5 kill-check (pre-registered): O5 on same-moment Odds API snapshots.
import json, glob, re, math
import numpy as np, pandas as pd
R = pd.read_pickle('/tmp/model/own_ncaab.pkl')
def norm(x):
    n = str(x or '').lower(); n = re.sub(r"['’.]", '', n).replace('&', ' and '); n = re.sub(r'[^a-z0-9 ]', ' ', n)
    n = re.sub(r'\b(saint|state|st)\b', 'st', n); return re.sub(r'\s+', ' ', n).strip()
def hit(a, b):
    x, y = norm(a), norm(b); return len(x) >= 3 and len(y) >= 3 and (x == y or x.startswith(y + ' ') or y.startswith(x + ' '))
imp = lambda o: -o / (-o + 100) if o < 0 else 100 / (o + 100)
dec = lambda o: 1 + o / 100 if o > 0 else 1 + 100 / -o
MINE = ['draftkings', 'fanduel', 'fanatics']; US = MINE + ['betmgm', 'williamhill_us', 'betrivers', 'espnbet']
link = {}; rows = []; pinlast = {}
snaps = []
for f in sorted(glob.glob('/tmp/od/oddsapi_hist/basketball_ncaab/*.json')):
    d = json.load(open(f))
    for s in d['snaps']: snaps.append(s)
snaps.sort(key=lambda s: s['at'])
def spreads(b, g):
    m = next((m for m in b['markets'] if m['key'] == 'spreads'), None)
    if not m: return None
    h = next((o for o in m['outcomes'] if o['name'] == g['home_team']), None); a = next((o for o in m['outcomes'] if o['name'] == g['away_team']), None)
    if not h or not a or h.get('point') is None: return None
    return (h['point'], h['price'], a['price'])
for s in snaps:
    at = pd.Timestamp(s['at'])
    for g in s['data']:
        st = pd.Timestamp(g['commence_time'])
        if st <= at: continue
        if g['id'] not in link:
            c = R[(R.date - st).abs() <= pd.Timedelta(hours=12)]
            m = c[[hit(a, g['home_team']) and hit(b, g['away_team']) for a, b in zip(c.home, c.away)]]; sw = False
            if m.empty: m = c[[hit(a, g['away_team']) and hit(b, g['home_team']) for a, b in zip(c.home, c.away)]]; sw = True
            link[g['id']] = None if len(m) != 1 else (m.iloc[0], sw)
        if link[g['id']] is None: continue
        e, sw = link[g['id']]
        bk = {b['key']: spreads(b, g) for b in g['bookmakers']}; bk = {k: v for k, v in bk.items() if v}
        if 'pinnacle' in bk: pinlast[g['id']] = bk['pinnacle']
        lines = {k: v for k, v in bk.items() if k in US}
        if len(lines) < 4: continue
        om = (-e.own_m if sw else e.own_m); margin = (e.as_ - e.hs) if sw else (e.hs - e.as_)
        for b in MINE:
            if b not in lines: continue
            L, hp, ap = lines[b]; med = float(np.median([v[0] for k, v in lines.items() if k != b]))
            for side in (1, -1):
                better = (L - med) * side
                if better < 1: continue
                pr = hp if side == 1 else ap
                if abs(pr) > 125: continue
                res = np.sign((margin + L) * side)
                pin = bk.get('pinnacle'); pin_ok = None
                if pin:   # does Pinnacle's current line also favour the bet vs this line? (pts)
                    pin_ok = (L - pin[0]) * side
                rows.append(dict(gid=g['id'], at=at, book=b, side=side, L=L, price=pr, better=better, own_edge=(om + L) * side, res=res,
                                 pnl=(dec(pr) - 1) if res > 0 else (-1.0 if res < 0 else 0.0), pin_pts=pin_ok, nobs=e.nobs,
                                 split='train' if st < pd.Timestamp('2026-07-01', tz='UTC') else 'holdout'))
D = pd.DataFrame(rows)
# CLV in points vs Pinnacle's last pre-tip snapshot (side's handicap advantage)
D['clv_pts'] = [((L - pinlast[g][0]) * sd) if g in pinlast else np.nan for g, L, sd in zip(D.gid, D.L, D.side)]
D = D[(D.res != 0) & (D.nobs >= 3)]
# first sighting per game-side; best (most points better) of my books at that moment
D = D.sort_values(['at', 'better'], ascending=[True, False]).drop_duplicates(['gid', 'side'])
f = lambda g: pd.Series(dict(n=len(g), ats=(g.res > 0).mean().round(3), roi=g.pnl.mean().round(3), clv_pts=g.clv_pts.mean().round(2), clv_pos=(g.clv_pts > 0).mean().round(2)))
print('same-moment US outliers (>= 1 pt better than other US books), first sighting per game-side:'); print(D.groupby('split').apply(f))
print('\nK5: + our model >= 2 pts:'); print(D[D.own_edge >= 2].groupby('split').apply(f))
print('\nmodel < 0:'); print(D[D.own_edge < 0].groupby('split').apply(f))
print('\nPinnacle also on our side by >= 0.5 pt (AGREE-like):'); print(D[D.pin_pts >= 0.5].groupby('split').apply(f))
print('\nPinnacle on our side AND model >= 2:'); print(D[(D.pin_pts >= 0.5) & (D.own_edge >= 2)].groupby('split').apply(f))
print('\nPinnacle NOT on our side (pin_pts < 0.5) + model >= 2:'); print(D[(D.pin_pts < 0.5) & (D.own_edge >= 2)].groupby('split').apply(f))
D.to_pickle('/tmp/model/k5.pkl')
