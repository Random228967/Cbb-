# O5 (pre-registered): DK/FD/Fanatics OPENING spread beats the other books' opening median by >= 1 pt AND our model favours that side
# by >= 2 pts vs the bet line -> ATS at the opening line > 52.4% (screen 2024-25, holdout 2025-26 + 2026-27). Data: SBR per-book opens.
import glob, gzip, json, re
import numpy as np, pandas as pd
R = pd.read_pickle('/tmp/model/own_ncaab.pkl')
def norm(x):
    n = str(x or '').lower(); n = re.sub(r"['’.]", '', n).replace('&', ' and '); n = re.sub(r'[^a-z0-9 ]', ' ', n)
    n = re.sub(r'\b(saint|state|st)\b', 'st', n); return re.sub(r'\s+', ' ', n).strip()
def hit(a, b):
    x, y = norm(a), norm(b); return len(x) >= 3 and len(y) >= 3 and (x == y or x.startswith(y + ' ') or y.startswith(x + ' '))
seen = {}
for f in sorted(glob.glob('/tmp/od/sbr/2023*.gz') + glob.glob('/tmp/od/sbr/202[4-6]*.gz') + glob.glob('/tmp/od/sbr2/ncaa-basketball/*.gz')):
    for l in gzip.open(f, 'rt'):
        g = json.loads(l)
        if g.get('status') == 'Final' and g.get('hs') is not None: seen[g['gid']] = g
print('SBR final games', len(seen))
R['d'] = R.date.dt.tz_convert('America/New_York').dt.strftime('%Y%m%d')
byday = {d: x for d, x in R.groupby('d')}
MINE = ['draftkings', 'fanduel', 'fanatics']
rows = []
for g in seen.values():
    st = pd.Timestamp(g['start']); d = st.tz_convert('America/New_York').strftime('%Y%m%d')
    c = byday.get(d)
    if c is None: continue
    m = c[[hit(a, g['home']) and hit(b, g['away']) for a, b in zip(c.home, c.away)]]; sw = False
    if m.empty: m = c[[hit(a, g['away']) and hit(b, g['home']) for a, b in zip(c.home, c.away)]]; sw = True
    if len(m) != 1: continue
    e = m.iloc[0]; om = -e.own_m if sw else e.own_m      # own predicted SBR-home margin
    if e.nobs < 3 or np.isnan(om): continue
    opens = {b: (v['so']['hs'], v['so']['hp'], v['so']['ap']) for b, v in g['books'].items() if v.get('so') and v['so'].get('hs') is not None and v['so'].get('hp') and abs(v['so']['hp']) <= 125 and abs(v['so']['ap']) <= 125}
    if len(opens) < 4: continue
    margin = g['hs'] - g['as']; season = e.season
    for b in MINE:
        if b not in opens: continue
        others = [x[0] for k, x in opens.items() if k != b]
        med = float(np.median(others)); L, hp, ap = opens[b]
        for side in (1, -1):                       # 1 = home at L, -1 = away at -L
            better = (L - med) * side                # pts better than the others' median for this side
            if better < 1: continue
            own_edge = (om + L) * side               # our model's margin vs the bet line for this side (+ = we like it)
            res = np.sign((margin + L) * side)
            pr = hp if side == 1 else ap; dec = 1 + (pr / 100 if pr > 0 else 100 / -pr)
            rows.append(dict(season=season, book=b, better=better, own_edge=own_edge, res=res, line=L, price=pr, pnl=(dec - 1) if res > 0 else -1.0))
D = pd.DataFrame(rows); D = D[D.res != 0]
D['split'] = np.where(D.season == 2024, 'build', np.where(D.season == 2025, 'screen', 'holdout'))
f = lambda g: pd.Series(dict(n=len(g), ats=(g.res > 0).mean().round(3), roi=g.pnl.mean().round(3), med_price=g.price.median()))
print('all US-outlier openers (>=1 pt better than other books):'); print(D.groupby('split').apply(f))
print('\nO5: + our model favours the side by >= 2 pts:'); print(D[D.own_edge >= 2].groupby('split').apply(f))
print('\n(descriptive) model disagrees (own_edge < 0):'); print(D[D.own_edge < 0].groupby('split').apply(f))

print('\nby book (screen+holdout, model >= 2):'); print(D[(D.own_edge >= 2) & (D.split != 'build')].groupby('book').apply(f))
print('\nby own_edge bucket (screen+holdout):'); D['eb'] = pd.cut(D.own_edge, [-99, -2, 0, 2, 4, 99]); print(D[D.split != 'build'].groupby('eb').apply(f))
D.to_pickle('/tmp/model/o5.pkl')
