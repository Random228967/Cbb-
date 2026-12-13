import pandas as pd, numpy as np
df = pd.read_pickle('/tmp/model/hist_cands.pkl'); df = df[(df.res != 0.5) & (df.lg == 'basketball_ncaab')]
df['day'] = df['at'].dt.tz_convert('America/New_York').dt.date
def pick(d, P, C): return d[(d.ev >= P) & (d.ev_cons >= C)].sort_values('at').drop_duplicates(['gid', 'mk', 'side'])
print('ROI heatmap (ALL data; rows = Pinnacle edge min, cols = other-US edge min), n in brackets')
for P in [.01, .02, .03, .04, .05]:
    line = []
    for C in [-.02, 0, .01, .02, .03, .05]:
        g = pick(df, P, C); line.append(f'{100*g.pnl.mean():6.1f}% [{len(g):3d}]')
    print(f'pin>={P:.2f}: ' + '  '.join(line))
print('cols: others>= -0.02 / 0 / 0.01 / 0.02 / 0.03 / 0.05')
g = pick(df, .02, .01)
# day-clustered bootstrap
rng = np.random.default_rng(0); days = g.day.unique(); by = {d: x.pnl.values for d, x in g.groupby('day')}
bs = []
for _ in range(5000):
    s = rng.choice(days, len(days)); v = np.concatenate([by[d] for d in s]); bs.append(v.mean())
bs = np.array(bs); print(f'\nrule pin>=2% & others>=1%: ROI {100*g.pnl.mean():.1f}%, day-clustered 90% CI [{100*np.percentile(bs,5):.1f}%, {100*np.percentile(bs,95):.1f}%], P(ROI<=0) {np.mean(bs<=0):.3f}')
# spreads/totals only (near -110)
st = g[g.mk != 'h2h']
by = {d: x.pnl.values for d, x in st.groupby('day')}; days = list(by)
bs = np.array([np.concatenate([by[d] for d in rng.choice(days, len(days))]).mean() for _ in range(5000)])
print(f'spreads+totals only: n={len(st)} win {100*st.res.mean():.1f}% ROI {100*st.pnl.mean():.1f}%, 90% CI [{100*np.percentile(bs,5):.1f}%, {100*np.percentile(bs,95):.1f}%], P(ROI<=0) {np.mean(bs<=0):.3f}')
# placebo: same rule but on the OTHER side of the same markets (should lose)
