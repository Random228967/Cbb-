import pandas as pd, numpy as np, itertools
df = pd.read_pickle('/tmp/model/hist_cands.pkl'); df = df[(df.res != 0.5) & (df.lg == 'basketball_ncaab')]
def sel(d, pmin, cmin, bmin, trans, mk):
    m = (d.ev >= pmin) & (d.ev_cons >= cmin)
    if bmin is not None: m &= (d.ev_bol >= bmin)
    if not trans: m &= (d.ldiff == 0)
    if mk != 'all': m &= (d.mk == mk)
    return d[m].sort_values('at').drop_duplicates(['gid', 'mk', 'side'])
rows = []
for pmin, cmin, bmin, trans, mk in itertools.product([.01, .02, .03, .04, .05], [0, .01, .02, .03, .04, .05], [None, 0, .02], [True, False], ['all', 'spreads', 'totals', 'h2h']):
    r = {}
    for s in ['train', 'holdout']:
        g = sel(df[df.season == s], pmin, cmin, bmin, trans, mk)
        n = len(g); r[s + '_n'] = n; r[s + '_roi'] = g.pnl.mean() if n else np.nan; r[s + '_win'] = g.res.mean() if n else np.nan
        r[s + '_t'] = g.pnl.mean() / (g.pnl.std() / np.sqrt(n)) if n > 5 else np.nan
    rows.append(dict(pmin=pmin, cmin=cmin, bmin=bmin, trans=trans, mk=mk, **r))
R = pd.DataFrame(rows)
R = R[(R.train_n >= 40)]
print('configs', len(R))
top = R.sort_values('train_t', ascending=False).head(25)
pd.set_option('display.width', 250)
print(top.round(3).to_string(index=False))
print('\nholdout ROI of the top-25 train configs: mean', round(top.holdout_roi.mean(), 3), 'share positive', (top.holdout_roi > 0).mean())
print('holdout ROI of ALL configs: mean', round(R.holdout_roi.mean(), 3), 'corr(train_roi, holdout_roi)', round(R[['train_roi', 'holdout_roi']].corr().iloc[0, 1], 2))
