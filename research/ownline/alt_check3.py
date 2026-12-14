# A1 critique follow-up (Nemotron/Muse): no model at all. Fair = Pinnacle's OWN alt ladder no-vig at the same line.
# Also: how far is our empirical model from Pinnacle's alt no-vig (calibration).
import json
import numpy as np, pandas as pd
imp = lambda o: -o / (-o + 100) if o < 0 else 100 / (o + 100); dec = lambda o: 1 + o / 100 if o > 0 else 1 + 100 / -o
rows = []
for e in json.load(open('/tmp/model/alt.json')):
    bk = {b['k']: {m['k']: m['o'] for m in b['m']} for b in e['books']}
    P = bk.get('pinnacle', {}); pins = (P.get('spreads') or []) + (P.get('alternate_spreads') or [])
    # Pinnacle no-vig P(home covers at home line L): needs both H at L and A at -L
    H = {o[1]: o[2] for o in pins if o[0] == 'H'}; A = {o[1]: o[2] for o in pins if o[0] == 'A'}
    fair = {L: imp(H[L]) / (imp(H[L]) + imp(A[-L])) for L in H if -L in A}
    pinmainL = [o[1] for o in P.get('spreads', []) if o[0] == 'H'][0]
    hold = {L: imp(H[L]) + imp(A[-L]) - 1 for L in fair}
    for L in sorted(fair): rows.append(dict(sp=e['sp'][11:], book='pinnacle', side='H', L=L, pts=L - pinmainL, hold=hold[L]))
    for b in ('draftkings', 'fanduel'):
        mainL = [o[1] for o in bk.get(b, {}).get('spreads', []) if o[0] == 'H']
        if not mainL: continue
        for kind in ('spreads', 'alternate_spreads'):
            for side, L, pr in bk.get(b, {}).get(kind, []):
                hl = L if side == 'H' else -L
                if hl not in fair: continue
                p = fair[hl] if side == 'H' else 1 - fair[hl]
                rows.append(dict(sp=e['sp'][11:], book=b, side=side, L=L, pts=L - (mainL[0] if side == 'H' else -mainL[0]), ev=p * dec(pr) - 1, p=p))
D = pd.DataFrame(rows)
D['bucket'] = pd.cut(D.pts, [-30, -6.5, -3.5, -0.75, 0.75, 3.5, 6.5, 30], labels=['sell 7+', 'sell 4-6', 'sell 1-3', 'main', 'buy 1-3', 'buy 4-6', 'buy 7+'])
print('Pinnacle hold by distance from its main line:'); print(D[D.book == 'pinnacle'].groupby(['sp', pd.cut(D[D.book == 'pinnacle'].pts.abs(), [-0.1, 0.75, 3.5, 6.5, 30])]).hold.agg(['size', 'mean']).round(4))
print('\nDK/FD EV vs Pinnacle alt no-vig at the SAME line:'); print(D[D.book != 'pinnacle'].groupby(['sp', 'bucket']).agg(n=('ev', 'size'), ev=('ev', 'mean'), p=('p', 'mean')).round(3).dropna())
