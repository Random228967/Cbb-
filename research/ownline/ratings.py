# OUR OWN NCAAB LINES (Dec 14 2026). Walk-forward score-based ratings, independent of any betting market.
# Points model:  home_pts = mu + hca*(1-neutral)/2 + O[home] + D[away];  away_pts = mu - hca*(1-neutral)/2 + O[away] + D[home]
# Fit each morning by weighted ridge on the season's games so far (exponential time decay), shrunk toward last season's
# ratings x CARRY (preseason prior). Every game is predicted with ratings fit only on games from EARLIER days.
# Output /tmp/model/own_ncaab.pkl: one row per game with our spread (home margin), total, and ESPN open/close lines.
# Tuning uses ONLY the 2023-24 season (BUILD); 2024-25 = SCREEN; 2025-26 + 2026-27 = HOLDOUT.
import sys, glob, gzip, json
import numpy as np, pandas as pd
from scipy.sparse import csr_matrix, vstack, identity
from scipy.sparse.linalg import lsqr
OD = '/tmp/od/research'
def load_games():
    rows = []
    for f in sorted(glob.glob(f'{OD}/espn2/ncaab/*.jsonl.gz')):
        for l in gzip.open(f, 'rt'):
            g = json.loads(l); h, a = g['home'], g['away']
            if h.get('score') is None or a.get('score') is None or g.get('stype') not in (2, 3): continue
            rows.append(dict(id=int(g['id']), date=pd.Timestamp(g['date']), season=g['season'], neutral=bool(g['neutral']), conf=bool(g['conf']),
                             hid=str(h['id']), aid=str(a['id']), home=h['name'], away=a['name'], hs=h['score'], as_=a['score']))
    G = pd.DataFrame(rows).drop_duplicates('id')
    G = G[(G.hs > 0) & (G.as_ > 0)]
    G['day'] = G.date.dt.tz_convert('America/New_York').dt.strftime('%Y%m%d')
    oc = pd.read_csv(f'{OD}/espn_open_close.csv.gz')[['id', 'open_spread', 'close_spread', 'open_total', 'close_total', 'provider']]
    G = G.merge(oc, on='id', how='left')
    return G.sort_values(['day', 'id']).reset_index(drop=True)

def run(G, half_life=90.0, lam=0.1, carry=0.95, lam0=20.0, lam_hl=14.0):
    teams = sorted(set(G.hid) | set(G.aid)); ix = {t: i for i, t in enumerate(teams)}; T = len(teams)
    nP = 2 * T + 2                      # O[0..T), D[T..2T), mu, hca
    prior = np.zeros(nP); prior[2 * T] = 70.0; prior[2 * T + 1] = 3.0
    out_m = np.full(len(G), np.nan); out_t = np.full(len(G), np.nan); nobs = np.zeros(len(G))
    cur = None; season_rows = []
    days = G.groupby('day', sort=True).groups
    theta = prior.copy(); gp = {}
    for day, idx in days.items():
        season = G.season[idx[0]]
        if season != cur:                       # new season: prior = last season's ratings shrunk toward 0
            if cur is not None:
                p = theta.copy(); p[:2 * T] *= carry; prior = p
            cur = season; season_rows = []; theta = prior.copy(); gp = {}; d0 = pd.Timestamp(day)
        # predict today's games with theta (fit on earlier days only)
        for i in idx:
            h, a = ix[G.hid[i]], ix[G.aid[i]]; nh = 0.0 if G.neutral[i] else 1.0
            ph = theta[2 * T] + theta[2 * T + 1] * nh / 2 + theta[h] + theta[T + a]
            pa = theta[2 * T] - theta[2 * T + 1] * nh / 2 + theta[a] + theta[T + h]
            out_m[i] = ph - pa; out_t[i] = ph + pa; nobs[i] = min(gp.get(h, 0), gp.get(a, 0))
        season_rows.extend(idx)
        for i in idx:
            for t in (ix[G.hid[i]], ix[G.aid[i]]): gp[t] = gp.get(t, 0) + 1
        # refit on all of this season's games so far
        S = G.loc[season_rows]; n = len(S)
        age = (pd.Timestamp(day) - pd.to_datetime(S.day)).dt.days.values
        w = np.sqrt(0.5 ** (age / half_life))
        hi = S.hid.map(ix).values; ai = S.aid.map(ix).values; nh = np.where(S.neutral.values, 0.0, 1.0)
        r = np.arange(n)
        def block(off_i, def_i, sgn):
            rows = np.concatenate([r, r, r, r]); cols = np.concatenate([off_i, T + def_i, np.full(n, 2 * T), np.full(n, 2 * T + 1)])
            vals = np.concatenate([w, w, w, w * sgn * nh / 2])
            return csr_matrix((vals, (rows, cols)), shape=(n, nP))
        A = vstack([block(hi, ai, 1.0), block(ai, hi, -1.0)])
        y = np.concatenate([S.hs.values * w, S.as_.values * w])
        lt = lam + lam0 * 0.5 ** ((pd.Timestamp(day) - d0).days / lam_hl)   # strong prior early in the season, fading
        reg = identity(nP, format='csr') * np.sqrt(lt); reg = reg.tolil(); reg[2 * T, 2 * T] = 0.01; reg[2 * T + 1, 2 * T + 1] = 0.3; reg = reg.tocsr()
        A2 = vstack([A, reg]); y2 = np.concatenate([y, reg.diagonal() * prior])
        theta = lsqr(A2, y2, x0=theta, atol=1e-8, btol=1e-8, iter_lim=400)[0]
    G = G.copy(); G['own_m'] = out_m; G['own_t'] = out_t; G['nobs'] = nobs
    return G

if __name__ == '__main__':
    G = load_games(); print('games', len(G), G.groupby('season').size().to_dict())
    args = dict(a.split('=') for a in sys.argv[1:]); args = {k: float(v) for k, v in args.items()}
    R = run(G, **args); R.to_pickle('/tmp/model/own_ncaab.pkl')
    R['margin'] = R.hs - R.as_; R['tot'] = R.hs + R.as_
    for s, g in R[R.nobs >= 3].groupby('season'):
        c = g.close_spread.notna()
        print(s, 'n', len(g), 'own MAE margin %.2f' % (g.own_m - g.margin).abs().mean(),
              '| on lined games: own %.2f vs close %.2f vs open %.2f' % ((g.own_m - g.margin)[c].abs().mean(), (-g.close_spread - g.margin)[c].abs().mean(), (-g.open_spread - g.margin)[c].abs().mean()),
              '| totals own %.2f vs close %.2f' % ((g.own_t - g.tot)[g.close_total.notna()].abs().mean(), (g.close_total - g.tot).abs().mean()))
