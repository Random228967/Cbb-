#!/usr/bin/env python3
"""Pre-registered edge search with a three-stage split.
  BUILD  2018-19..2021-22 : choose each angle's direction / threshold here only
  SCREEN 2022-23          : angle must win >= 52.4% (n >= 150) to advance
  HOLD   2023-24, 2024-25 : touched once, only for angles that pass the screen
Break-even at -110 is 52.38%.
"""
import math, warnings
import numpy as np, pandas as pd
from sklearn.linear_model import LogisticRegression
from sklearn.ensemble import HistGradientBoostingClassifier
from sklearn.impute import SimpleImputer
from sklearn.pipeline import make_pipeline
from sklearn.preprocessing import StandardScaler
warnings.filterwarnings('ignore')

BE = 0.5238
d = pd.read_csv('/home/claude/data/features.csv', parse_dates=['date'])
BUILD = ['2018-19', '2019-20', '2020-21', '2021-22']; SCREEN = ['2022-23']; HOLD = ['2023-24', '2024-25']
d['stage'] = np.select([d.season.isin(BUILD), d.season.isin(SCREEN), d.season.isin(HOLD)], ['build', 'screen', 'hold'], 'none')
S = d[d.spread.notna() & (d.ats != 0) & (d.stage != 'none')].copy()
T = d[d.total_line.notna() & (d.ou != 0) & (d.stage != 'none')].copy()
S['home_cov'] = (S.ats > 0).astype(int); T['over'] = (T.ou > 0).astype(int)


def stats(won):
    n = len(won)
    if n == 0: return 0, float('nan'), float('nan')
    w = float(np.mean(won)); return n, w, math.sqrt(w * (1 - w) / n)


results = []


def angle(name, frame, target, mask_fn, side_fn):
    """side_fn(df) -> +1 bet home/over, -1 bet away/under (sign learned on BUILD)."""
    b = frame[frame.stage == 'build']
    m = mask_fn(b)
    won_pos = np.where(side_fn(b[m]) > 0, b[m][target] == 1, b[m][target] == 0)
    flip = 1 if np.mean(won_pos) >= 0.5 else -1          # direction chosen on BUILD only
    out = {'angle': name}
    for st in ('build', 'screen', 'hold'):
        g = frame[frame.stage == st]; gm = g[mask_fn(g)]
        side = flip * side_fn(gm)
        won = np.where(side > 0, gm[target] == 1, gm[target] == 0)
        out[st] = stats(won)
    results.append(out)


ones = lambda df: pd.Series(1, index=df.index)
edge = lambda col: (lambda df: np.sign(df[col] - df.spread))
tedge = lambda col: (lambda df: np.sign(df[col] - df.total_line))

# ---------- SPREAD angles ----------
for col in ('m_base', 'm_cap', 'm_slow'):
    for thr in (4, 7, 10):
        angle(f'spread: {col} edge >= {thr}', S, 'home_cov', lambda df, c=col, t=thr: (df[c] - df.spread).abs() >= t, edge(col))
angle('spread: home team rest edge >= 3 days', S, 'home_cov', lambda df: df.rest_diff.abs() >= 3, lambda df: np.sign(df.rest_diff))
angle('spread: either team on 1 day rest', S, 'home_cov', lambda df: (df.rest_h <= 1) ^ (df.rest_a <= 1), lambda df: np.where(df.rest_h <= 1, -1, 1))
angle('spread: team covered last game by 15+', S, 'home_cov', lambda df: (df.lastats_h >= 15) ^ (df.lastats_a >= 15), lambda df: np.where(df.lastats_h >= 15, 1, -1))
angle('spread: team missed cover last game by 15+', S, 'home_cov', lambda df: (df.lastats_h <= -15) ^ (df.lastats_a <= -15), lambda df: np.where(df.lastats_h <= -15, 1, -1))
angle('spread: ATS-form rating gap >= 4', S, 'home_cov', lambda df: (df.atsr_h - df.atsr_a).abs() >= 4, lambda df: np.sign(df.atsr_h - df.atsr_a))
angle('spread: season cover rate gap >= 0.25', S, 'home_cov', lambda df: (df.covrate_h - df.covrate_a).abs() >= 0.25, lambda df: np.sign(df.covrate_h - df.covrate_a))
angle('spread: home underdogs', S, 'home_cov', lambda df: df.spread < 0, ones)
angle('spread: home dogs of 1-6', S, 'home_cov', lambda df: (df.spread < 0) & (df.spread >= -6), ones)
angle('spread: road favorites of 1-6', S, 'home_cov', lambda df: (df.spread < 0) & (df.spread >= -6), lambda df: -ones(df))
angle('spread: home favorites of 12+', S, 'home_cov', lambda df: df.spread >= 12, ones)
angle('spread: early season (first 3 weeks) model edge >= 4', S, 'home_cov', lambda df: (df.day_of_season < 21) & ((df.m_cap - df.spread).abs() >= 4), edge('m_cap'))
angle('spread: after team blowout loss of 25+', S, 'home_cov', lambda df: (df.lastmarg_h <= -25) ^ (df.lastmarg_a <= -25), lambda df: np.where(df.lastmarg_h <= -25, 1, -1))

# ---------- TOTAL angles ----------
for col in ('t_base', 't_cap', 't_slow'):
    for thr in (4, 8):
        angle(f'total: {col} edge >= {thr}', T, 'over', lambda df, c=col, t=thr: (df[c] - df.total_line).abs() >= t, tedge(col))
angle('total: both teams trending over (ewma > 4)', T, 'over', lambda df: (df.our_h > 4) & (df.our_a > 4), ones)
angle('total: both teams trending under (ewma < -4)', T, 'over', lambda df: (df.our_h < -4) & (df.our_a < -4), ones)
angle('total: line 155+', T, 'over', lambda df: df.total_line >= 155, ones)
angle('total: line under 130', T, 'over', lambda df: df.total_line < 130, ones)
angle('total: early season (first 3 weeks)', T, 'over', lambda df: df.day_of_season < 21, ones)
angle('total: big spread game (14+)', T, 'over', lambda df: df.spread.abs() >= 14, ones)
angle('total: either team on 1 day rest', T, 'over', lambda df: (df.rest_h <= 1) | (df.rest_a <= 1), ones)

# ---------- ML models ----------
FS = ['spread', 'm_base', 'm_cap', 'm_slow', 'rest_h', 'rest_a', 'rest_diff', 'gp_h', 'gp_a', 'lastats_h', 'lastats_a', 'ats3_h', 'ats3_a',
      'covrate_h', 'covrate_a', 'lastmarg_h', 'lastmarg_a', 'atsr_h', 'atsr_a', 'day_of_season', 'total_line']
FT = ['total_line', 'spread', 't_base', 't_cap', 't_slow', 'our_h', 'our_a', 'rest_h', 'rest_a', 'gp_h', 'gp_a', 'day_of_season']


def ml(name, frame, target, feats, model):
    X = frame[feats].copy()
    for c in feats:
        if c.startswith(('m_', 't_')): X[c] = frame[c] - (frame.total_line if target == 'over' else frame.spread)   # use edge vs line
    tr = frame.stage == 'build'
    model.fit(X[tr], frame[target][tr])
    p = pd.Series(model.predict_proba(X)[:, 1], index=frame.index)
    ll = {}
    for st in ('build', 'screen', 'hold'):
        g = frame.stage == st; y = frame[target][g]; pp = p[g].clip(0.01, 0.99)
        ll[st] = -np.mean(y * np.log(pp) + (1 - y) * np.log(1 - pp))
    for thr in (0.53, 0.55):
        out = {'angle': f'{name} p>={thr}'}
        for st in ('build', 'screen', 'hold'):
            g = frame[frame.stage == st]; pg = p[g.index]; m = (pg >= thr) | (pg <= 1 - thr)
            won = np.where(pg[m] >= 0.5, g[m][target] == 1, g[m][target] == 0)
            out[st] = stats(won)
        out['ll'] = ll
        results.append(out)


ml('spread ML: logistic', S, 'home_cov', FS, make_pipeline(SimpleImputer(strategy='median'), StandardScaler(), LogisticRegression(C=0.05, max_iter=500)))
ml('spread ML: boosted trees', S, 'home_cov', FS, HistGradientBoostingClassifier(max_depth=3, learning_rate=0.03, max_iter=200, min_samples_leaf=200, l2_regularization=1.0))
ml('total ML: logistic', T, 'over', FT, make_pipeline(SimpleImputer(strategy='median'), StandardScaler(), LogisticRegression(C=0.05, max_iter=500)))
ml('total ML: boosted trees', T, 'over', FT, HistGradientBoostingClassifier(max_depth=3, learning_rate=0.03, max_iter=200, min_samples_leaf=200, l2_regularization=1.0))

# ---------- report ----------
fmt = lambda t: f'{t[0]:5d} {100*t[1]:5.1f}%' if t[0] else '    0   n/a '
print(f'{"angle":<52}{"BUILD":>14}{"SCREEN":>14}  verdict')
passed = []
for r in results:
    b, s_ = r['build'], r['screen']
    ok = b[0] >= 150 and b[1] >= BE and s_[0] >= 150 and s_[1] >= BE
    if ok: passed.append(r)
    print(f'{r["angle"]:<52}{fmt(b):>14}{fmt(s_):>14}  {"PASS -> holdout" if ok else ""}')
print(f'\n{len(results)} angles tested, {len(passed)} passed build + screen.')
print('\nHOLDOUT (2023-24 + 2024-25), only for angles that passed:')
for r in passed:
    h = r['hold']; z = (h[1] - BE) / h[2] if h[0] else float('nan')
    roi = (h[1] * (1 + 100 / 110) - 1) * 100
    print(f'  {r["angle"]:<50} n={h[0]:5d} win {100*h[1]:5.1f}% ±{100*h[2]:.1f}  ROI {roi:+.1f}%  z vs break-even {z:+.2f}')
print('\nML log loss (coin flip = 0.6931; lower is better):')
for r in results:
    if 'll' in r and r['angle'].endswith('0.53'):
        print(f'  {r["angle"][:-8]:<34} build {r["ll"]["build"]:.4f}  screen {r["ll"]["screen"]:.4f}  hold {r["ll"]["hold"]:.4f}')
