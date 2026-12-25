# OUR OWN T-Rank-STYLE WOMEN'S RATING (Dec 25 2026, user request). Not T-Rank: rebuilt from box scores with the published ideas, no data from barttorvik.com. Paper research only.
# Data: sportsdataverse / wehoop women's team box scores (CC-BY-4.0). Only games between two Division I teams.
# Possessions = FGA - ORB + TO + 0.475*FTA, averaged over both teams. Each game's efficiency is adjusted for the opponent and the site, then averaged; repeated until it settles.
# Recency (published T-Rank rule): full weight for 40 days, then -1% a day to 60% at day 80. Prior = last season's final rating pulled toward average, counted as G0 games.
import pandas as pd, numpy as np, sys
C = 'gid date st tid name ha pts fgm fga tpm tpa ftm fta orb drb to tto teto opp'.split()
def load(y, D='/tmp/tr'):
    d = pd.read_csv(f'{D}/{y}.txt', sep='|', names=C); d = d.drop_duplicates(['gid', 'tid']); n = d.groupby('tid').size(); d1 = set(n[n >= 8].index)
    nm = d.drop_duplicates('tid').set_index('tid').name.to_dict()
    a = d[d.ha == 'home'].merge(d[d.ha == 'away'], on='gid', suffixes=('_h', '_a')); a = a[a.tid_h.isin(d1) & a.tid_a.isin(d1) & (a.pts_h + a.pts_a > 0)].copy()
    for s in 'ha': a['ps_' + s] = a['fga_' + s] - a['orb_' + s] + a['tto_' + s] + .475 * a['fta_' + s]
    a['poss'] = (a.ps_h + a.ps_a) / 2; a['date'] = pd.to_datetime(a.date_h); return a.sort_values('date').reset_index(drop=True), sorted(d1), nm
def fit(g, teams, asof, prior=None, G0=0., home=.014, half=True, it=60):
    """g = games before asof. Returns DataFrame O, D, T (per 100 possessions, per 40 min) and the league averages."""
    ix = {t: i for i, t in enumerate(teams)}; h = g.tid_h.map(ix).values; a = g.tid_a.map(ix).values; n = len(teams); p = g.poss.values
    eh, ea = 100 * g.pts_h.values / p, 100 * g.pts_a.values / p; age = (asof - g.date).dt.days.values; w = np.clip(1 - .01 * (age - 40), .6, 1) if half else np.ones(len(g))
    nu = g.neu.values if 'neu' in g else np.zeros(len(g), bool); H = np.where(nu, 0, home); m = np.average(np.r_[eh, ea], weights=np.r_[w, w]) if len(g) else prior[3]; mt = np.average(p, weights=w) if len(g) else prior[4]
    P = np.array([prior[k].reindex(teams).fillna(v).values for k, v in ((0, .97), (1, 1.03), (2, 1.0))]) if prior is not None else np.ones((3, n))
    O, D, T = P[0].copy(), P[1].copy(), P[2].copy(); add = lambda i, v: np.bincount(i, v, n); W = add(h, w) + add(a, w) + G0 + 1e-9
    for _ in range(it):
        On = (add(h, w * eh / m / (1 + H) / D[a]) + add(a, w * ea / m / (1 - H) / D[h]) + G0 * P[0]) / W
        Dn = (add(h, w * ea / m / (1 - H) / O[a]) + add(a, w * eh / m / (1 + H) / O[h]) + G0 * P[1]) / W
        Tn = (add(h, w * p / mt / T[a]) + add(a, w * p / mt / T[h]) + G0 * P[2]) / W
        O, D, T = .5 * (O + On), .5 * (D + Dn), .5 * (T + Tn); O /= O.mean(); D /= D.mean(); T /= T.mean()
    return O, D, T, m, mt
def as_prior(r, teams, rho): return [pd.Series(1 + rho * (x - 1), index=teams) for x in r[:3]] + [r[3], r[4]]
def walk(y, prior, G0, home=.014, D='/tmp/tr', step=1):
    g, teams, nm = load(y, D); out = []; days = g.date.unique()
    for d in days[::1]:
        past = g[g.date < d]; now = g[g.date == d]; ix = {t: i for i, t in enumerate(teams)}
        O, De, T, m, mt = fit(past, teams, pd.Timestamp(d), prior, G0, home) if len(past) else fit(past, teams, pd.Timestamp(d), prior, max(G0, 1), home, it=1)
        i, j = now.tid_h.map(ix).values, now.tid_a.map(ix).values; pos = T[i] * T[j] * mt
        ph, pa = O[i] * De[j] * m * pos / 100, O[j] * De[i] * m * pos / 100; n = np.minimum(np.array([(past.tid_h == t).sum() + (past.tid_a == t).sum() for t in now.tid_h]), np.array([(past.tid_h == t).sum() + (past.tid_a == t).sum() for t in now.tid_a]))
        out.append(pd.DataFrame(dict(gid=now.gid.values, date=d, h=now.tid_h.values, a=now.tid_a.values, raw=ph - pa, tot=ph + pa, m=(now.pts_h - now.pts_a).values, t=(now.pts_h + now.pts_a).values, n=n)))
    return pd.concat(out), g, teams, nm
