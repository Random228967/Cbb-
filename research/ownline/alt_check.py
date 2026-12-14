# A1 alt-line kill-check (Dec 14 2026): EV of DK/FD alternate spreads vs Pinnacle no-vig main line + normal margin model.
import json, math, sys
import numpy as np, pandas as pd
from statistics import NormalDist
N = NormalDist()
imp = lambda o: -o / (-o + 100) if o < 0 else 100 / (o + 100)
dec = lambda o: 1 + o / 100 if o > 0 else 1 + 100 / -o
SD = {'basketball_nba': 12.0, 'basketball_ncaab': 11.0}
rows = []
for e in json.load(open(sys.argv[1] if len(sys.argv) > 1 else '/tmp/model/alt.json')):
    bk = {b['k']: {m['k']: m['o'] for m in b['m']} for b in e['books']}
    pin = bk.get('pinnacle', {}).get('spreads')
    if not pin: continue
    h = [o for o in pin if o[0] == 'H'][0]; a = [o for o in pin if o[0] == 'A'][0]
    ph = imp(h[2]) / (imp(h[2]) + imp(a[2])); sd = SD[e['sp']]
    mu = sd * N.inv_cdf(ph) - h[1]          # P(home covers at line L) = Phi((mu + L)/sd)
    for b in ('draftkings', 'fanduel'):
        main = bk.get(b, {}).get('spreads') or []
        mainL = [o[1] for o in main if o[0] == 'H']
        if not mainL: continue
        for kind in ('spreads', 'alternate_spreads'):
            for side, L, pr in bk.get(b, {}).get(kind, []):
                p = N.cdf((mu + L) / sd) if side == 'H' else N.cdf((-mu + L) / sd)
                sideMain = mainL[0] if side == 'H' else -mainL[0]
                rows.append(dict(game=e['away'] + ' @ ' + e['home'], sp=e['sp'], book=b, kind=kind, side=side, L=L, price=pr, p=p, ev=p * dec(pr) - 1, pts_vs_main=L - sideMain))
D = pd.DataFrame(rows)
D['bucket'] = pd.cut(D.pts_vs_main, [-30, -6.5, -3.5, -0.75, 0.75, 3.5, 6.5, 30], labels=['sell 7+', 'sell 4-6', 'sell 1-3', 'main', 'buy 1-3', 'buy 4-6', 'buy 7+'])
pd.set_option('display.width', 200)
print(D.groupby(['sp', 'bucket']).agg(n=('ev', 'size'), ev=('ev', 'mean'), p=('p', 'mean'), best_ev=('ev', 'max')).round(3).dropna())
print(D.groupby(['book', 'bucket']).agg(n=('ev', 'size'), ev=('ev', 'mean')).round(3).dropna())
D.to_csv('/tmp/model/alt_rows.csv', index=False)
