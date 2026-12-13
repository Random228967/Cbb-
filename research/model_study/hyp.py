import pandas as pd, numpy as np
df = pd.read_pickle('/tmp/model/hist_cands.pkl'); df = df[df.res != 0.5]
MY = ['draftkings', 'fanduel', 'fanatics']
def first(d): return d.sort_values('at').drop_duplicates(['gid', 'mk', 'side'])   # one bet per game/market/side: first time it qualifies (best book at that moment)
def rep(g, name):
    n = len(g)
    if n < 10: print(f'{name:52s} n={n}'); return
    r = g.pnl.mean(); se = g.pnl.std() / np.sqrt(n)
    print(f'{name:52s} n={n:4d} win {100*g.res.mean():5.1f}% ROI {100*r:6.1f}% ±{100*se:4.1f} t={r/se:5.2f} units {g.pnl.sum():+6.1f} | US-close beat {100*(g.uclv>0).mean():3.0f}% avgCLV {100*g.uclv.mean():5.2f}')
H = {
 'A pin>=3 & US-others>=3 (both agree)': lambda d: (d.ev >= .03) & (d.ev_cons >= .03),
 'B pin>=5 & US-others>=5 (current full rule)': lambda d: (d.ev >= .05) & (d.ev_cons >= .05),
 'C pin-led: pin>=5 & US-others<5': lambda d: (d.ev >= .05) & ~(d.ev_cons >= .05),
 'D pin>=3 & BetOnline>=2': lambda d: (d.ev >= .03) & (d.ev_bol >= .02),
 'E pin>=3 & BetOnline>=2 & US-others>=0': lambda d: (d.ev >= .03) & (d.ev_bol >= .02) & (d.ev_cons >= 0),
 'F pin>=3 same line as Pinnacle (no translation)': lambda d: (d.ev >= .03) & (d.ldiff == 0),
 'G pin>=3 translated line': lambda d: (d.ev >= .03) & (d.ldiff > 0),
 'H pin>=2 & US-others>=2 & BetOnline>=0': lambda d: (d.ev >= .02) & (d.ev_cons >= .02) & (d.ev_bol >= 0),
}
for lg in ['basketball_ncaab', 'basketball_nba']:
    for books, bl in [('your 3 books', MY), ('all 7 US books', None)]:
        for season in ['train', 'holdout']:
            d = df[(df.lg == lg) & (df.season == season)]
            if bl: d = d[d.book.isin(bl)]
            print(f'\n=== {lg} · {season} · {books} ===')
            for k, f in H.items():
                g = d[f(d)]
                g = g.sort_values('ev', ascending=False).pipe(lambda x: x.sort_values('at')).drop_duplicates(['gid', 'mk', 'side'])
                rep(g, k)
