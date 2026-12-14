# O4 (pre-registered): bet our side at the DK/ESPN BET open when |own - open| >= th.
import numpy as np, pandas as pd
R = pd.read_pickle('/tmp/model/own_ncaab.pkl'); R['margin'] = R.hs - R.as_
D = R[R.open_spread.notna() & R.close_spread.notna() & (R.nobs >= 3)].copy()
D['split'] = np.where(D.season == 2024, 'build', np.where(D.season == 2025, 'screen', 'holdout'))
D['dis'] = (-D.own_m) - D.open_spread            # + = we make home WORSE than the open says -> our side = away
for th in (3, 4):
    q = D[D.dis.abs() >= th].copy()
    sd = -np.sign(q.dis)                          # +1 = home, -1 = away
    q['res'] = np.sign((q.margin + q.open_spread) * sd); q['clv'] = (q.open_spread - q.close_spread) * -sd   # pts gained vs close (+ good)
    q['res_c'] = np.sign((q.margin + q.close_spread) * sd)
    q = q[q.res != 0]
    q['mo'] = np.where(q.day.str[4:6].isin(['11', '12']), 'Nov-Dec', 'Jan-Apr')
    print(f'th={th}'); print(q.groupby(['split']).apply(lambda g: pd.Series(dict(n=len(g), ats_open=(g.res > 0).mean().round(3), clv_pts=g.clv.mean().round(2), ats_close=(g.res_c > 0).mean().round(3)))))
    print(q[q.split != 'build'].groupby(['split', 'mo']).apply(lambda g: pd.Series(dict(n=len(g), ats_open=(g.res > 0).mean().round(3), clv_pts=g.clv.mean().round(2)))))
