#!/usr/bin/env python3
"""Walk-forward backtest of a ratings-vs-market approach on free NCAAB lines.

Ratings: online offense/defense point ratings, updated after every game in date order,
so each prediction uses only games played before it (no lookahead).
  home_pts = mu + off[h] + dfn[a] + hca/2 ;  away_pts = mu + off[a] + dfn[h] - hca/2
  (dfn = points allowed above average; higher is worse defense)
Learning rate and season carryover are tuned on 2018-19..2021-22 only, then frozen
and judged on 2022-23..2024-25 (out of sample).
Engine translation (app defaults): sigma 11 (spread), 15 (total); p_model = Phi(edge/sigma);
p_final = w*p_model + (1-w)*0.5 with model weight w = 0.30 (mkt weight 70);
Bet when EV at -110 >= 3% (p_final >= 0.5395), Lean >= 1.5%.
"""
import glob, math, sys
import numpy as np, pandas as pd

HCA, SIG_S, SIG_T = 3.0, 11.0, 15.0
TRAIN = ['2018-19', '2019-20', '2020-21', '2021-22']
TEST = ['2022-23', '2023-24', '2024-25']

d = pd.concat([pd.read_csv(f) for f in sorted(glob.glob('/home/claude/data/lines_20*.csv'))], ignore_index=True)
d = d.drop_duplicates('game_id')
d = d[d.season.isin(TRAIN + TEST + ['2016-17', '2017-18'])].copy()   # 2016-18 used only to warm up ratings
d['date'] = pd.to_datetime(d['date'], errors='coerce')
d = d.dropna(subset=['date']).sort_values(['date', 'game_id']).reset_index(drop=True)
d['margin'] = d.home_score - d.away_score
d['tot'] = d.home_score + d.away_score
season_start = d.groupby('season').date.transform('min')
d['day_of_season'] = (d.date - season_start).dt.days


def run(lr, carry, out=False):
    off, dfn = {}, {}
    mu, cur = 70.0, None
    pm, pt = np.empty(len(d)), np.empty(len(d))
    for i, r in enumerate(d.itertuples(index=False)):
        if r.season != cur:                      # new season: regress ratings toward average
            cur = r.season
            for k in off: off[k] *= carry; dfn[k] *= carry
        for t in (r.home, r.away):
            if t not in off: off[t], dfn[t] = -4.0, 4.0     # unseen team: assume below average (often non-D1)
        h, a = r.home, r.away
        ph = mu + off[h] + dfn[a] + HCA / 2
        pa = mu + off[a] + dfn[h] - HCA / 2
        pm[i], pt[i] = ph - pa, ph + pa
        eh, ea = r.home_score - ph, r.away_score - pa
        off[h] += lr * eh; dfn[a] += lr * eh
        off[a] += lr * ea; dfn[h] += lr * ea
        mu += 0.002 * (eh + ea) / 2
    return pm, pt


def mae(pm, mask):
    return np.mean(np.abs(d.margin.values[mask] - pm[mask]))


train_mask = d.season.isin(TRAIN).values & (d.day_of_season.values >= 21)
best = None
for lr in (0.04, 0.06, 0.08, 0.10, 0.13):
    for carry in (0.4, 0.55, 0.7, 0.85):
        pm, _ = run(lr, carry)
        m = mae(pm, train_mask)
        if best is None or m < best[0]: best = (m, lr, carry)
print(f'tuned on train seasons: lr={best[1]} carry={best[2]} (margin MAE {best[0]:.2f})')
pm, pt = run(best[1], best[2])
d['model_margin'], d['model_total'] = pm, pt

Phi = lambda z: 0.5 * (1 + math.erf(z / math.sqrt(2)))
s = d[(d.spread_on_grid == 1) & d.season.isin(TRAIN + TEST)].copy()
s['split'] = np.where(s.season.isin(TEST), 'TEST', 'train')
s['edge'] = s.model_margin - s.home_favored_by            # >0: model likes home vs the spread
s['ats'] = s.margin - s.home_favored_by                    # >0: home covered
s = s[s.ats != 0]
s['pick_home'] = s.edge > 0
s['won'] = np.where(s.pick_home, s.ats > 0, s.ats < 0)
s['abs_edge'] = s.edge.abs()
s['p_model'] = [Phi(e / SIG_S) for e in s.abs_edge]
s['p_final'] = 0.30 * s.p_model + 0.70 * 0.5
s['tier'] = np.where(s.p_final >= 0.5395, 'Bet', np.where(s.p_final >= 0.5317, 'Lean', 'Pass'))
s['pick_dog'] = np.where(s.pick_home, s.home_favored_by < 0, s.home_favored_by > 0)
s['line_size'] = s.home_favored_by.abs()

ROI = lambda w: (w.mean() * (1 + 100 / 110) - 1) * 100   # flat bets at -110


def row(label, g):
    if len(g) == 0: return f'{label:<38} n=0'
    w = g.won.astype(float)
    se = math.sqrt(w.mean() * (1 - w.mean()) / len(w)) * 100
    return f'{label:<38} n={len(g):6d}  win {100*w.mean():5.1f}% (±{se:.1f})  ROI {ROI(w):+5.1f}%'


test = s[s.split == 'TEST']
print('\nMargin accuracy on TEST seasons (lower is better):')
print(f'  market spread MAE {np.mean(np.abs(test.margin + 0 - test.home_favored_by)):.2f} | model MAE {np.mean(np.abs(test.margin - test.model_margin)):.2f}')
print('\nSPREADS, out-of-sample TEST seasons (2022-23..2024-25), break-even 52.4%:')
for lo, hi in [(0, 2), (2, 4), (4, 6), (6, 9), (9, 99)]:
    print(row(f'  model edge {lo}-{hi} pts', test[(test.abs_edge >= lo) & (test.abs_edge < hi)]))
for t in ('Bet', 'Lean'):
    print(row(f'  engine tier {t} (mkt weight 70)', test[test.tier == t]))
print(row('  Bet tier, after first 3 weeks', test[(test.tier == 'Bet') & (test.day_of_season >= 21)]))
print(row('  Bet tier, first 3 weeks only', test[(test.tier == 'Bet') & (test.day_of_season < 21)]))
print(row('  Bet tier on underdogs of 20+', test[(test.tier == 'Bet') & test.pick_dog & (test.line_size >= 20)]))
print(row('  Bet tier on underdogs of 10-20', test[(test.tier == 'Bet') & test.pick_dog & (test.line_size >= 10) & (test.line_size < 20)]))
print(row('  Bet tier on underdogs under 10', test[(test.tier == 'Bet') & test.pick_dog & (test.line_size < 10)]))
print(row('  Bet tier on favorites', test[(test.tier == 'Bet') & ~test.pick_dog]))
print('\n  same Bet rule on TRAIN seasons, for comparison:')
print(row('  engine tier Bet (train)', s[(s.split == 'train') & (s.tier == 'Bet')]))
print('\n  Bet tier by season:')
for se_, g in s[s.tier == 'Bet'].groupby('season'): print(row('   ' + se_, g))

# best-case: does weighting the model more help? (log loss of cover prob, TEST)
print('\nModel weight vs market, log loss on TEST (market-only = 0.6931):')
for w_ in (0.0, 0.1, 0.2, 0.3, 0.5):
    p = 0.5 + w_ * (np.array([Phi(e / SIG_S) for e in test.edge]) - 0.5)   # prob home covers
    y = (test.ats > 0).astype(float).values
    ll = -np.mean(y * np.log(p) + (1 - y) * np.log(1 - p))
    print(f'  weight {w_:.1f}: {ll:.4f}')

# TOTALS
t = d[d.total_line.notna() & d.season.isin(TEST)].copy()
t['ou'] = t.tot - t.total_line
t = t[t.ou != 0]
t['edge'] = t.model_total - t.total_line
t['won'] = np.where(t.edge > 0, t.ou > 0, t.ou < 0)
t['abs_edge'] = t.edge.abs()
t['p_final'] = [0.30 * Phi(e / SIG_T) + 0.35 for e in t.abs_edge]
print('\nTOTALS, TEST seasons:')
print(f'  market total MAE {np.mean(np.abs(t.ou)):.2f} | model MAE {np.mean(np.abs(t.tot - t.model_total)):.2f}')
for lo, hi in [(0, 3), (3, 6), (6, 10), (10, 99)]:
    print(row(f'  model edge {lo}-{hi} pts', t[(t.abs_edge >= lo) & (t.abs_edge < hi)]))
print(row('  engine tier Bet (totals)', t[t.p_final >= 0.5395]))
for side, m in (('Over', t.edge > 0), ('Under', t.edge < 0)):
    print(row(f'  Bet tier, {side}', t[(t.p_final >= 0.5395) & m]))

s.to_csv('/home/claude/data/backtest_spread_picks.csv', index=False)
