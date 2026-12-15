# Z3 (Dec 15): multi-book AGREE. Hypothesis (pre-registered in EXPLORATION_LOG): 2+ target books qualifying at once -> lower CLV/ROI.
import pandas as pd, numpy as np
d = pd.read_pickle('/tmp/model/hist_cands.pkl')
d = d[d.lg == 'basketball_ncaab']
a = d[(d.ev >= .02) & (d.ev_cons >= .01) & (d.ev <= .25) & (d.price <= 300)].copy()
UB = ['draftkings', 'fanduel', 'fanatics']
k = ['gid', 'at', 'mk', 'side']
a['nq'] = a.groupby(k).book.transform('nunique')
a = a.sort_values('at')
first = a.groupby(['gid', 'mk', 'side']).head(1)   # first time it qualifies (one bet per game/market/side)
first = first.copy()
first['multi'] = np.where(first.nq >= 2, '2+', '1')
def summ(g):
    return pd.Series(dict(n=len(g), win=(g.res == 1).mean(), roi=g.pnl.mean(), clv=g.clv.mean(), clv_pos=(g.clv > 0).mean(), uclv=g.uclv.mean(), ev=g.ev.mean()))
print(first.groupby(['season', 'multi']).apply(summ).round(3))
print('\nuser books only (DK/FD/Fanatics picks):')
f2 = first[first.book.isin(UB)]
print(f2.groupby(['season', 'multi']).apply(summ).round(3))
# bootstrap by day for diff in clv, holdout
for s in ['train', 'holdout']:
    x = first[first.season == s]; x = x.assign(day=x.at.dt.date)
    days = x.day.unique(); rng = np.random.default_rng(0); diffs = []
    for _ in range(2000):
        b = x[x.day.isin(rng.choice(days, len(days)))]
        b = pd.concat([x[x.day == dd] for dd in rng.choice(days, len(days))])
        m1 = b[b.multi == '1'].clv.mean(); m2 = b[b.multi == '2+'].clv.mean(); diffs.append(m1 - m2)
    print(s, 'CLV(1) - CLV(2+) 90% CI', np.nanpercentile(diffs, [5, 95]).round(4))
