#!/usr/bin/env python3
"""Market-implied ratings vs the opener.
Ratings are fit to past CLOSING spreads (the market's own view), updated one day at a time,
and every game's prediction is made before any of that day's games update the ratings.
If an opener disagrees with what the market itself has been implying, the line should move toward
the market ratings, and betting the opener should capture that.
Stages: BUILD 2023-24 (lr / carry chosen here), SCREEN 2024-25, HOLD 2025-26 + current season.
"""
import math
import numpy as np, pandas as pd

g = pd.read_csv('/home/claude/data/espn_games_rated.csv', parse_dates=['date'])
g = g.sort_values(['date', 'id']).reset_index(drop=True)


def run(lr, carry, lr_tot=None):
    r, o, dd = {}, {}, {}
    hca, mu, cur = 3.0, 70.0, None
    pm = np.full(len(g), np.nan); pt = np.full(len(g), np.nan)
    for day, idx in g.groupby('date', sort=True).groups.items():
        rows = g.loc[idx]
        season = rows.season.iloc[0]
        if season != cur:
            cur = season
            for k in r: r[k] *= carry
            for k in o: o[k] *= carry; dd[k] *= carry
        for i, x in rows.iterrows():          # predict the whole day first
            h, a = x.home_id, x.away_id
            pm[i] = r.get(h, -6.0) - r.get(a, -6.0) + (0 if x.neutral else hca)
            pt[i] = 2 * mu + o.get(h, 0) + dd.get(a, 0) + o.get(a, 0) + dd.get(h, 0)
        for i, x in rows.iterrows():          # then learn from the day's closing lines
            h, a = x.home_id, x.away_id
            if not np.isnan(x.close_spread):
                err = -x.close_spread - pm[i]
                r[h] = r.get(h, -6.0) + lr * err; r[a] = r.get(a, -6.0) - lr * err
                if not x.neutral: hca += 0.002 * err
            if lr_tot and not np.isnan(x.close_total):
                e = (x.close_total - pt[i]) / 4
                for t in (h, a): o[t] = o.get(t, 0) + lr_tot * e; dd[t] = dd.get(t, 0) + lr_tot * e
                mu += 0.001 * e
    return pm, pt


s_mask = g.open_spread.notna() & g.close_spread.notna()
build = (g.season == 2023) & s_mask & (g.date.dt.month.isin([12, 1, 2, 3]))
best = None
for lr in (0.10, 0.15, 0.20, 0.30):
    for carry in (0.6, 0.8):
        pm, _ = run(lr, carry)
        m = np.nanmean(np.abs(pm[build] - (-g.close_spread[build])))
        if best is None or m < best[0]: best = (m, lr, carry)
print(f'chosen on build: lr={best[1]} carry={best[2]} (MAE to closing spread {best[0]:.2f})')
best_t = None
for lt in (0.05, 0.10, 0.20):
    _, pt = run(best[1], best[2], lt)
    bt = (g.season == 2023) & g.close_total.notna() & g.date.dt.month.isin([12, 1, 2, 3])
    m = np.nanmean(np.abs(pt[bt] - g.close_total[bt]))
    if best_t is None or m < best_t[0]: best_t = (m, lt)
print(f'totals lr chosen on build: {best_t[1]} (MAE to closing total {best_t[0]:.2f})')
g['mkt_margin'], g['mkt_total'] = run(best[1], best[2], best_t[1])

s = g[s_mask].copy()
s['exp_open'], s['exp_close'] = -s.open_spread, -s.close_spread
s['ats_open'] = s.margin - s.exp_open
s['move'] = s.exp_close - s.exp_open
s['stage'] = s.season.map({2023: 'build', 2024: 'screen', 2025: 'hold', 2026: 'hold'})
s['gp_ok'] = s.date.dt.month.isin([12, 1, 2, 3, 4])      # ratings need a month of data


def rep(label, x, won, clv):
    n = len(x); w = np.mean(won) if n else float('nan'); se = math.sqrt(w * (1 - w) / n) if n else float('nan')
    print(f'   {label:<48} n={n:5d}  win {100*w:5.1f}% ±{100*se:.1f}  ROI {(w*(1+100/110)-1)*100:+5.1f}%  CLV {np.mean(clv):+.2f} pts')


print('\nMAE vs final margin (lower is better), HOLD:')
h = s[s.stage == 'hold']
print(f'   opener {np.mean(np.abs(h.margin - h.exp_open)):.2f} | close {np.mean(np.abs(h.margin - h.exp_close)):.2f} | market ratings {np.mean(np.abs(h.margin - h.mkt_margin)):.2f} | results model {np.mean(np.abs(h.margin - h.model_margin)):.2f}')

for name, col in (('market-ratings', 'mkt_margin'), ('market+results blend', None)):
    if col is None:
        s['blend'] = 0.7 * s.mkt_margin + 0.3 * s.model_margin; col = 'blend'
    s['edge'] = s[col] - s.exp_open
    print(f'\nSPREADS: {name} vs the opener (bet the opener; break-even 52.4%)')
    for stg in ('build', 'screen', 'hold'):
        x = s[(s.stage == stg) & s.gp_ok]; mv = x.move != 0
        print(f'   [{stg}] line moved toward this view {100*np.mean(np.sign(x.move[mv]) == np.sign(x.edge[mv])):.1f}% of moved games')
    for thr in (1, 2, 3, 4):
        for stg in ('build', 'screen', 'hold'):
            x = s[(s.stage == stg) & s.gp_ok & (s.edge.abs() >= thr) & (s.ats_open != 0)]
            side = np.sign(x.edge)
            rep(f'edge >= {thr} [{stg}]', x, np.where(side > 0, x.ats_open > 0, x.ats_open < 0), side * x.move)

t = g[g.open_total.notna() & g.close_total.notna()].copy()
t['stage'] = t.season.map({2023: 'build', 2024: 'screen', 2025: 'hold', 2026: 'hold'})
t = t[t.date.dt.month.isin([12, 1, 2, 3, 4])]
t['edge'] = t.mkt_total - t.open_total; t['move'] = t.close_total - t.open_total; t['ou'] = t.tot - t.open_total
print('\nTOTALS: market-implied totals vs the opener')
for thr in (2, 3, 5):
    for stg in ('build', 'screen', 'hold'):
        x = t[(t.stage == stg) & (t.edge.abs() >= thr) & (t.ou != 0)]; side = np.sign(x.edge)
        rep(f'edge >= {thr} [{stg}]', x, np.where(side > 0, x.ou > 0, x.ou < 0), side * x.move)
g.to_csv('/home/claude/data/espn_games_rated.csv', index=False)
