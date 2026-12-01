#!/usr/bin/env python3
"""Opening-line edge tests on free ESPN open/close data.
Stages: BUILD = 2023-24, SCREEN = 2024-25, HOLD = 2025-26 + 2026-27 to date.
Ratings: walk-forward off/def point ratings over every completed game in date order, seeded by
running the same model over ncaahoopR results 2016-17..2022-23 (teams matched on ESPN location name).
Key question: does the model know something the OPENING line doesn't (does the line move toward it)?
"""
import glob, math, sys
import numpy as np, pandas as pd

BE = 0.5238
g = pd.read_csv(sys.argv[1])
g['date'] = pd.to_datetime(g.day.astype(str), format='%Y%m%d')
g = g.dropna(subset=['home_score', 'away_score']).drop_duplicates('id').sort_values(['date', 'id']).reset_index(drop=True)
g['season'] = np.where(g.date.dt.month >= 8, g.date.dt.year, g.date.dt.year - 1)
g['stage'] = g.season.map({2023: 'build', 2024: 'screen', 2025: 'hold', 2026: 'hold'})
g['margin'] = g.home_score - g.away_score; g['tot'] = g.home_score + g.away_score
loc = lambda name: name

# ---- seed ratings from older ncaahoopR results ----
old = pd.concat([pd.read_csv(f) for f in sorted(glob.glob('/home/claude/data/lines_20*.csv'))], ignore_index=True)
old = old[old.season <= '2022-23'].copy(); old['date'] = pd.to_datetime(old.date, errors='coerce')
old = old.dropna(subset=['date']).sort_values('date')
HCA, LR, CARRY = 3.0, 0.10, 0.85
off, dfn, mu = {}, {}, 70.0


def step(h, a, hs, as_, neutral, cur_season, state):
    if state.get('season') != cur_season:
        state['season'] = cur_season
        for k in off: off[k] *= CARRY; dfn[k] *= CARRY
    for t in (h, a):
        if t not in off: off[t], dfn[t] = -4.0, 4.0
    hca = 0 if neutral else HCA
    ph = state['mu'] + off[h] + dfn[a] + hca / 2; pa = state['mu'] + off[a] + dfn[h] - hca / 2
    eh, ea = hs - ph, as_ - pa
    off[h] += LR * eh; dfn[a] += LR * eh; off[a] += LR * ea; dfn[h] += LR * ea
    state['mu'] += 0.002 * (eh + ea) / 2
    return ph - pa, ph + pa


st = {'mu': 70.0}
for r in old.itertuples(index=False):
    step(r.home, r.away, r.home_score, r.away_score, False, r.season, st)
# ESPN names -> strip mascot by matching longest known prefix
known = sorted(off.keys(), key=len, reverse=True)
cache = {}


def key(name):
    if name in cache: return cache[name]
    k = next((kk for kk in known if name.startswith(kk + ' ') or name == kk), name)
    cache[name] = k; return k


mm, mt = np.empty(len(g)), np.empty(len(g))
for i, r in enumerate(g.itertuples(index=False)):
    mm[i], mt[i] = step(key(r.home), key(r.away), r.home_score, r.away_score, bool(r.neutral), r.season, st)
g['model_margin'], g['model_total'] = mm, mt
matched = np.mean([key(n) != n for n in pd.concat([g.home, g.away]).unique()])
print(f'games {len(g)} | team names matched to rating history {matched:.0%}')

# ---- spreads: home-side line, negative = home favored -> expected home margin = -line ----
s = g[g.open_spread.notna() & g.close_spread.notna() & g.stage.notna()].copy()
s['exp_open'], s['exp_close'] = -s.open_spread, -s.close_spread
s['edge_open'] = s.model_margin - s.exp_open           # >0 model likes home vs opener
s['move'] = s.exp_close - s.exp_open                     # >0 market moved toward home
s['ats_open'] = s.margin - s.exp_open; s['ats_close'] = s.margin - s.exp_close
print(f'spread games with open+close: {len(s)} | by stage {s.stage.value_counts().to_dict()}')

print('\n1) Does the line move toward the model? (slope of move on model edge vs opener; >0 = model has info the opener lacks)')
for stg in ('build', 'screen', 'hold'):
    x = s[s.stage == stg]; b = np.polyfit(x.edge_open.clip(-15, 15), x.move, 1)[0]
    agree = np.mean(np.sign(x.move[x.move != 0]) == np.sign(x.edge_open[x.move != 0]))
    print(f'   {stg:<7} n={len(x):5d}  slope {b:+.3f}  line moved toward model {100*agree:.1f}% of moved games')


def report(label, x, won, clv=None):
    n = len(x); w = np.mean(won) if n else float('nan'); se = math.sqrt(w * (1 - w) / n) if n else float('nan')
    roi = (w * (1 + 100 / 110) - 1) * 100
    c = f'  avg CLV {np.mean(clv):+.2f} pts' if clv is not None and n else ''
    print(f'   {label:<44} n={n:5d}  win {100*w:5.1f}% ±{100*se:.1f}  ROI {roi:+5.1f}%{c}')
    return n, w


print('\n2) Bet the model side AT THE OPENER (win % graded vs the opening line; break-even 52.4%)')
res = {}
for thr in (2, 4, 6, 8):
    for stg in ('build', 'screen', 'hold'):
        x = s[(s.stage == stg) & (s.edge_open.abs() >= thr) & (s.ats_open != 0)]
        side = np.sign(x.edge_open)
        won = np.where(side > 0, x.ats_open > 0, x.ats_open < 0)
        clv = side * x.move
        res[(thr, stg)] = report(f'edge vs opener >= {thr}  [{stg}]', x, won, clv)

print('\n3) Follow or fade the move, bet at the CLOSE (direction chosen on build)')
for thr in (1, 2, 3):
    b = s[(s.stage == 'build') & (s.move.abs() >= thr) & (s.ats_close != 0)]
    follow = np.mean(np.where(b.move > 0, b.ats_close > 0, b.ats_close < 0)); d = 1 if follow >= 0.5 else -1
    for stg in ('build', 'screen', 'hold'):
        x = s[(s.stage == stg) & (s.move.abs() >= thr) & (s.ats_close != 0)]
        won = np.where(d * x.move > 0, x.ats_close > 0, x.ats_close < 0)
        report(f'{"follow" if d > 0 else "fade"} moves >= {thr} pts  [{stg}]', x, won)

# ---- totals at the opener ----
t = g[g.open_total.notna() & g.close_total.notna() & g.stage.notna()].copy()
t['edge_open'] = t.model_total - t.open_total; t['move'] = t.close_total - t.open_total
t['ou_open'] = t.tot - t.open_total
print('\n4) Totals: does the total move toward the model? / bet model side at the opener')
for stg in ('build', 'screen', 'hold'):
    x = t[t.stage == stg]; agree = np.mean(np.sign(x.move[x.move != 0]) == np.sign(x.edge_open[x.move != 0]))
    print(f'   {stg:<7} n={len(x):5d}  total moved toward model {100*agree:.1f}%')
for thr in (4, 8):
    for stg in ('build', 'screen', 'hold'):
        x = t[(t.stage == stg) & (t.edge_open.abs() >= thr) & (t.ou_open != 0)]
        side = np.sign(x.edge_open); won = np.where(side > 0, x.ou_open > 0, x.ou_open < 0)
        report(f'total edge vs opener >= {thr}  [{stg}]', x, won, side * x.move)
for stg in ('build', 'screen', 'hold'):
    x = t[(t.stage == stg) & (t.open_total < 130) & (t.ou_open != 0)]
    report(f'Over at opener, total < 130  [{stg}]', x, x.ou_open > 0)
g.to_csv('/home/claude/data/espn_games_rated.csv', index=False)
