import pandas as pd, numpy as np, sys
df = pd.read_pickle('/tmp/model/hist_cands.pkl'); df = df[(df.res != 0.5) & (df.lg == 'basketball_ncaab')]
P, C = float(sys.argv[1]), float(sys.argv[2])
MY = ['draftkings', 'fanduel', 'fanatics']
def rep(g, name):
    n = len(g)
    if n < 8: print(f'{name:40s} n={n}'); return
    r = g.pnl.mean(); se = g.pnl.std() / np.sqrt(n)
    print(f'{name:40s} n={n:4d} win {100*g.res.mean():5.1f}% ROI {100*r:6.1f}% ±{100*se:4.1f} t={r/se:5.2f} units {g.pnl.sum():+6.1f} medprice {g.price.median():+.0f} | US-close beat {100*(g.uclv>0).mean():3.0f}%')
for s in ['train', 'holdout', None]:
    d = df if s is None else df[df.season == s]
    g = d[(d.ev >= P) & (d.ev_cons >= C)].sort_values('at').drop_duplicates(['gid', 'mk', 'side'])
    print(f'\n== pin>={P} & US-others>={C} · {s or "ALL"} · {d['at'].dt.date.nunique()} days ==')
    rep(g, 'all')
    for k in ['mk']:
        for v, x in g.groupby(k): rep(x, f'{k}={v}')
    rep(g[g.book.isin(MY)], 'at your 3 books')
    rep(g[~g.book.isin(MY)], 'at other 4 books')
    for v, x in g.groupby('book'): rep(x, f'  {v}')
    for v, x in g.groupby(pd.cut(g.price, [-300, -130, -100, 100, 150, 300])): rep(x, f'price {v}')
    rep(g[g.ldiff == 0], 'same line as Pinnacle')
    rep(g[g.ldiff > 0], 'translated')
    for v, x in g.groupby(pd.cut(g.hrs, [0, 3, 8, 48])): rep(x, f'hrs {v}')
