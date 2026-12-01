#!/usr/bin/env python3
"""Build one row per game with PRE-GAME features only (no lookahead), written to data/features.csv.

Ratings variants (all walk-forward, updated after each game):
  base   : online off/def point ratings (lr 0.10, carry 0.85) - the earlier backtest model
  capped : same, but each game's margin error is capped at +/-15 (dampens blowouts)
  slow   : lr 0.06 (more history weight)
  ats    : per-team "beats the market" rating = EWMA of (team margin - closing spread)
Team context: rest days, games played, last-game margin vs spread, last-3 ATS average,
season-to-date cover rate, last-game blowout flag.
"""
import glob
import numpy as np, pandas as pd

HCA = 3.0
d = pd.concat([pd.read_csv(f) for f in sorted(glob.glob('/home/claude/data/lines_20*.csv'))], ignore_index=True)
d = d.drop_duplicates('game_id')
d['date'] = pd.to_datetime(d['date'], errors='coerce')
d = d.dropna(subset=['date']).sort_values(['date', 'game_id']).reset_index(drop=True)
d['margin'] = d.home_score - d.away_score
d['tot'] = d.home_score + d.away_score
d['day_of_season'] = (d.date - d.groupby('season').date.transform('min')).dt.days
d['spread'] = np.where(d.spread_on_grid == 1, d.home_favored_by, np.nan)


def ratings(lr, carry, cap):
    off, dfn, mu, cur = {}, {}, 70.0, None
    pm, pt = np.empty(len(d)), np.empty(len(d))
    for i, r in enumerate(d.itertuples(index=False)):
        if r.season != cur:
            cur = r.season
            for k in off: off[k] *= carry; dfn[k] *= carry
        for t in (r.home, r.away):
            if t not in off: off[t], dfn[t] = -4.0, 4.0
        h, a = r.home, r.away
        ph = mu + off[h] + dfn[a] + HCA / 2; pa = mu + off[a] + dfn[h] - HCA / 2
        pm[i], pt[i] = ph - pa, ph + pa
        eh, ea = np.clip(r.home_score - ph, -cap, cap), np.clip(r.away_score - pa, -cap, cap)
        off[h] += lr * eh; dfn[a] += lr * eh; off[a] += lr * ea; dfn[h] += lr * ea
        mu += 0.002 * (r.home_score - ph + r.away_score - pa) / 2
    return pm, pt


d['m_base'], d['t_base'] = ratings(0.10, 0.85, 999)
d['m_cap'], d['t_cap'] = ratings(0.10, 0.85, 15)
d['m_slow'], d['t_slow'] = ratings(0.06, 0.85, 999)

# per-team rolling context, walk-forward
last_date, gp, last_ats, ats_hist, cover_hist, last_marg, ats_ewma, ou_ewma = {}, {}, {}, {}, {}, {}, {}, {}
cols = {k: np.full(len(d), np.nan) for k in [
    'rest_h', 'rest_a', 'gp_h', 'gp_a', 'lastats_h', 'lastats_a', 'ats3_h', 'ats3_a',
    'covrate_h', 'covrate_a', 'lastmarg_h', 'lastmarg_a', 'atsr_h', 'atsr_a', 'our_h', 'our_a']}
cur = None
for i, r in enumerate(d.itertuples(index=False)):
    if r.season != cur:
        cur = r.season
        gp.clear(); ats_hist.clear(); cover_hist.clear(); last_ats.clear(); last_marg.clear()
        for k in ats_ewma: ats_ewma[k] *= 0.5
        for k in ou_ewma: ou_ewma[k] *= 0.5
    for side, t in (('h', r.home), ('a', r.away)):
        if t in last_date: cols['rest_' + side][i] = min((r.date - last_date[t]).days, 14)
        cols['gp_' + side][i] = gp.get(t, 0)
        if t in last_ats: cols['lastats_' + side][i] = last_ats[t]
        hist = ats_hist.get(t, [])
        if hist: cols['ats3_' + side][i] = np.mean(hist[-3:])
        ch = cover_hist.get(t, [])
        if len(ch) >= 3: cols['covrate_' + side][i] = np.mean(ch)
        if t in last_marg: cols['lastmarg_' + side][i] = last_marg[t]
        cols['atsr_' + side][i] = ats_ewma.get(t, 0.0)
        cols['our_' + side][i] = ou_ewma.get(t, 0.0)
    # update after the game
    for t, mg, sgn in ((r.home, r.margin, 1), (r.away, -r.margin, -1)):
        last_date[t] = r.date; gp[t] = gp.get(t, 0) + 1; last_marg[t] = mg
        if not np.isnan(r.spread):
            a = mg - sgn * r.spread                     # team margin vs its line
            last_ats[t] = a; ats_hist.setdefault(t, []).append(a)
            if a != 0: cover_hist.setdefault(t, []).append(1.0 if a > 0 else 0.0)
            ats_ewma[t] = 0.85 * ats_ewma.get(t, 0.0) + 0.15 * a
        if not np.isnan(r.total_line):
            ou_ewma[t] = 0.85 * ou_ewma.get(t, 0.0) + 0.15 * (r.tot - r.total_line)
for k, v in cols.items(): d[k] = v

d['rest_diff'] = d.rest_h - d.rest_a
d['ats'] = d.margin - d.spread
d['ou'] = d.tot - d.total_line
d.to_csv('/home/claude/data/features.csv', index=False)
print(len(d), 'games;', d.spread.notna().sum(), 'with real spread;', d.total_line.notna().sum(), 'with total')
