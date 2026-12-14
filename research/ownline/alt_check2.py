# A1 re-check with EMPIRICAL margin distributions (no normal assumption): residual r = home margin + closing home spread, taken
# from past games whose closing spread is within 2 pts of today's fair spread. P(home covers at L) = P(r > Sf - L).
import json, glob, gzip, math
import numpy as np, pandas as pd
from statistics import NormalDist
N = NormalDist(); imp = lambda o: -o / (-o + 100) if o < 0 else 100 / (o + 100); dec = lambda o: 1 + o / 100 if o > 0 else 1 + 100 / -o
nc = pd.read_csv('/tmp/od/research/espn_open_close.csv.gz').dropna(subset=['close_spread'])
nc = pd.DataFrame(dict(S=nc.close_spread, m=nc.home_score - nc.away_score))
nb = []
for f in glob.glob('/tmp/od/research/espn2/nba/*.gz'):
    for l in gzip.open(f, 'rt'):
        g = json.loads(l); o = g.get('odds') or {}
        if o.get('close_spread') is not None and g['home'].get('score') is not None: nb.append(dict(S=o['close_spread'], m=g['home']['score'] - g['away']['score']))
HIST = {'basketball_ncaab': nc, 'basketball_nba': pd.DataFrame(nb)}
print({k: len(v) for k, v in HIST.items()})
SD = {'basketball_nba': 12.0, 'basketball_ncaab': 11.0}
rows = []
for e in json.load(open('/tmp/model/alt.json')):
    bk = {b['k']: {m['k']: m['o'] for m in b['m']} for b in e['books']}
    pin = bk.get('pinnacle', {}).get('spreads')
    if not pin: continue
    h = [o for o in pin if o[0] == 'H'][0]; a = [o for o in pin if o[0] == 'A'][0]
    ph = imp(h[2]) / (imp(h[2]) + imp(a[2])); sd = SD[e['sp']]
    Sf = h[1] - sd * N.inv_cdf(ph) + 0.0     # fair home spread (where home covers 50%) -- small adjustment from the price
    Sf = -(sd * N.inv_cdf(ph) - h[1])
    H = HIST[e['sp']]; r = (H.m + H.S)[(H.S - Sf).abs() <= 2].values
    for b in ('draftkings', 'fanduel'):
        mainL = [o[1] for o in bk.get(b, {}).get('spreads', []) if o[0] == 'H']
        if not mainL: continue
        for kind in ('spreads', 'alternate_spreads'):
            for side, L, pr in bk.get(b, {}).get(kind, []):
                # home covers at home line L if margin + L > 0; with r = margin + Sf: r > Sf - L. Away at line L (away handicap): -margin + L > 0 -> r < Sf + L
                if side == 'H': p = (r > Sf - L).mean() + 0.5 * (r == Sf - L).mean()
                else: p = (r < Sf + L).mean() + 0.5 * (r == Sf + L).mean()
                sideMain = mainL[0] if side == 'H' else -mainL[0]
                rows.append(dict(sp=e['sp'], book=b, kind=kind, L=L, price=pr, p=p, ev=p * dec(pr) - 1, pts=L - sideMain, nhist=len(r)))
D = pd.DataFrame(rows)
D['bucket'] = pd.cut(D.pts, [-30, -6.5, -3.5, -0.75, 0.75, 3.5, 6.5, 30], labels=['sell 7+', 'sell 4-6', 'sell 1-3', 'main', 'buy 1-3', 'buy 4-6', 'buy 7+'])
print(D.groupby(['sp', 'bucket']).agg(n=('ev', 'size'), ev=('ev', 'mean'), p=('p', 'mean')).round(3).dropna())
