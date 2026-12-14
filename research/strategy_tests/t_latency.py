# Y1/Y2 (Dec 14 2026, pre-registered in EXPLORATION_LOG.md): book latency / edge persistence from Odds API snapshots.
# Needs /tmp/model/hist_cands.pkl (python3 research/model_study/hb.py). Rows = (snapshot, book, side) priced >= 0% vs Pinnacle no-vig.
import pandas as pd, numpy as np
df = pd.read_pickle('/tmp/model/hist_cands.pkl')
df = df[df.ldiff <= 1.0].copy()                     # line within 1 pt of Pinnacle's (keeps the slope conversion small)
key = ['gid', 'mk', 'book', 'side', 'line']
df['line'] = df['line'].fillna(-999)
snaps = df.groupby('gid')['at'].apply(lambda s: sorted(set(s))).to_dict()
idx = {tuple(r): ev for r, ev in zip(df[key + ['at']].itertuples(index=False, name=None), df.ev)}
def nxt(g, at):
    s = snaps[g]; i = s.index(at); return s[i + 1] if i + 1 < len(s) else None
df['nxt'] = [nxt(g, a) for g, a in zip(df.gid, df['at'])]
e = df[(df.ev >= 0.02) & df.nxt.notna()].copy()
e['ev_next'] = [idx.get((g, m, b, s, l, n)) for g, m, b, s, l, n in zip(e.gid, e.mk, e.book, e.side, e.line, e.nxt)]
e['persist'] = e.ev_next.fillna(-1) >= 0.02
e['gap_h'] = (e.nxt - e['at']).dt.total_seconds() / 3600
# Y2: Pinnacle moved toward this side since the previous snapshot? pin_move is in line points (spreads/totals, + = toward side
# for spreads) or prob (h2h). Convert to prob with the slope used in hb.py.
SL = {('basketball_ncaab', 'spreads'): 0.033, ('basketball_ncaab', 'totals'): 0.026, ('basketball_nba', 'spreads'): 0.030, ('basketball_nba', 'totals'): 0.022}
def mv(r):
    if pd.isna(r.pin_move): return np.nan
    if r.mk == 'h2h': return r.pin_move
    s = SL[(r.lg, r.mk)]
    # spreads: pin_move>0 = Pinnacle's line moved in this side's favour? hb.py: (pe-pprev)*(+1 home / -1 away) = line got bigger for the side
    # -> a bigger handicap for the side means Pinnacle thinks LESS of the side. Toward-side move in prob = -pin_move*slope.
    if r.mk == 'spreads': return -r.pin_move * s
    # totals: hb.py already signs pin_move per side (over: +total change, under: -total change) -> + = toward side
    return r.pin_move * s
e['pmv'] = e.apply(mv, axis=1)
def summ(g):
    return pd.Series(dict(n=len(g), persist=g.persist.mean(), gap_h=g.gap_h.median(), clv=g.clv.mean(), clv_pos=(g.clv > 0).mean(), roi=g.pnl.mean()))
pd.set_option('display.width', 200)
print('Y1 by book x season (prices >= 2% over Pinnacle no-vig, not the last snapshot):')
print(e.groupby(['book', 'season']).apply(summ).round(3))
print('\nY1 by book x market (pooled seasons, descriptive):')
print(e.groupby(['book', 'mk']).apply(summ).round(3))
e['grp'] = np.where(e.pmv >= 0.015, 'moved', np.where(e.pmv.abs() < 0.005, 'static', 'other'))
print('\nY2 moved (Pinnacle +1.5% toward side since prev snapshot) vs static:')
print(e[e.grp != 'other'].groupby(['grp', 'season']).apply(summ).round(3))
print(e[e.grp != 'other'].groupby(['grp', 'book']).apply(summ).round(3))
# one bet per game-market-side-book (first sighting) to avoid counting the same price several times
f = e.sort_values('at').drop_duplicates(['gid', 'mk', 'book', 'side'])
print('\nfirst sighting only, by book x season:')
print(f.groupby(['book', 'season']).apply(summ).round(3))
print(f[f.grp != 'other'].groupby(['grp', 'season']).apply(summ).round(3))
