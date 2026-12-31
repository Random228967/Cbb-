# ICE-EDGE v3.0 (the module as written in Gemini) against the simple benchmark, same player games, refitted monthly on past games only.
# Skater minutes and shots: MoneyPuck.com files (credit MoneyPuck.com). Closing win chance and total: ESPN closing lines on the odds-data branch.
import sys, os, io, glob, gzip, json, zipfile, csv, time, warnings; warnings.filterwarnings('ignore'); sys.path.insert(0, os.path.dirname(__file__))
import numpy as np, pandas as pd, bench, ice_v3_original as ice
from scipy.stats import nbinom
MP, OD = '/tmp/mp', sys.argv[1]; T0 = time.time(); say = lambda *a: print(f'[{time.time()-T0:.0f}s]', *a, flush=True)
FIX = {'L.A': 'LAK', 'N.J': 'NJD', 'S.J': 'SJS', 'T.B': 'TBL'}; ESPN = {'LA': 'LAK', 'NJ': 'NJD', 'SJ': 'SJS', 'TB': 'TBL', 'UTAH': 'UTA'}
class R:                                      # serve his downloader from the cached files
    def __init__(s, u): s.content = open(f"{MP}/shots_{u[-8:-4]}.zip", 'rb').read()
    def raise_for_status(s): pass
ice.requests.get = lambda u, timeout=0: R(u); Y = [2022, 2023, 2024, 2025, 2026]
sk, gm = ice.download_moneypuck_micro(Y); say('shots', len(sk))
F = []
for y in Y:
    z = zipfile.ZipFile(f'{MP}/{y}.zip'); d = pd.read_csv(z.open([n for n in z.namelist() if n.endswith('.csv')][0]), usecols=['playerId', 'name', 'gameId', 'playerTeam', 'opposingTeam', 'home_or_away', 'gameDate', 'position', 'situation', 'icetime', 'I_F_shotsOnGoal'])
    F.append(d[(d.gameId // 10000 % 100 == 2) & (d.position != 'G')])
d = pd.concat(F); K = ['gameId', 'playerId']; p = d.pivot_table(index=K, columns='situation', values=['icetime', 'I_F_shotsOnGoal'], aggfunc='sum').fillna(0)
s = d[d.situation == 'all'].drop_duplicates(K).set_index(K); g = lambda c, x: p[(c, x)].reindex(s.index).fillna(0).values
s['toi_pp_min'] = g('icetime', '5on4') / 60; s['toi_sh_min'] = g('icetime', '4on5') / 60; s['toi_ev_min'] = (s.icetime / 60 - s.toi_pp_min - s.toi_sh_min).clip(lower=0); s['toi_ot_min'] = 0.; s['pp5'] = g('I_F_shotsOnGoal', '5on4')
s = s.reset_index().rename(columns=dict(gameId='game_id', playerId='player_id', name='player_name', playerTeam='team', opposingTeam='opp_team', I_F_shotsOnGoal='sog_total')); s = s[s.icetime > 0]
s['team'], s['opp_team'] = s.team.replace(FIX), s.opp_team.replace(FIX); s['is_home'] = (s.home_or_away == 'HOME').astype(int); s['arena'] = np.where(s.is_home == 1, s.team, s.opp_team); s['pos_group'] = np.where(s.position == 'D', 'D', 'F'); s['game_date'] = pd.to_datetime(s.gameDate.astype(str))
spine = s.drop(columns=['gameDate', 'situation', 'home_or_away', 'icetime'])
G = []                                        # opposing starter = goalie who faced the most shots
for y in Y:
    z = zipfile.ZipFile(f'{MP}/shots_{y}.zip'); q = pd.read_csv(z.open([n for n in z.namelist() if n.endswith('.csv')][0]), usecols=['game_id', 'season', 'isPlayoffGame', 'teamCode', 'goalieIdForShot', 'shotWasOnGoal']); q = q[(q.isPlayoffGame == 0) & (q.shotWasOnGoal == 1) & q.goalieIdForShot.notna()]
    if q.game_id.max() < 1e6: q['game_id'] += q.season * 1_000_000
    c = q.groupby(['game_id', 'teamCode', 'goalieIdForShot']).size().reset_index(name='n').sort_values('n').drop_duplicates(['game_id', 'teamCode'], keep='last'); G.append(c)
G = pd.concat(G).rename(columns=dict(teamCode='team', goalieIdForShot='opp_starter_goalie_id')).drop(columns='n'); G['team'] = G.team.replace(FIX)
O = {}
imp = lambda o: -o / (100 - o) if o < 0 else 100 / (100 + o)
for f in glob.glob(f'{OD}/research/espn2/nhl/*.gz'):
    for l in gzip.open(f, 'rt'):
        e = json.loads(l); o = e.get('odds') or {}; h, a = (ESPN.get(e[x]['abbr'], e[x]['abbr']) for x in ('home', 'away')); mh, ma = o.get('close_ml_home'), o.get('close_ml_away'); w = imp(mh) / (imp(mh) + imp(ma)) if mh and ma else np.nan
        dd = f"{e['day'][:4]}-{e['day'][4:6]}-{e['day'][6:]}"; O[(dd, h)] = (w, o.get('close_total')); O[(dd, a)] = (1 - w, o.get('close_total'))
tg = spine[['game_id', 'team', 'game_date']].drop_duplicates(['game_id', 'team']); v = [O.get((str(x.game_date)[:10], x.team), (np.nan, np.nan)) for x in tg.itertuples()]
tg['pregame_win_prob'] = [x[0] for x in v]; tg['pregame_total'] = pd.to_numeric([x[1] for x in v]); ctx = tg.drop(columns='game_date').merge(G, on=['game_id', 'team'], how='left'); say('game lines found', round(ctx.pregame_win_prob.notna().mean(), 3), 'goalies', round(ctx.opp_starter_goalie_id.notna().mean(), 3))
ctx['pregame_win_prob'] = ctx.pregame_win_prob.fillna(.5); ctx['pregame_total'] = ctx.pregame_total.fillna(6.)   # as written, one missing moneyline crashes the whole slate
cfg = ice.IceEdgeV3Config()
def walk(spine, sk, tag):
    P = ice.build_v3_feature_panel(spine, sk, gm, ctx, cfg); say(tag, 'panel', len(P)); P['ym'] = P.game_date.dt.to_period('M'); out = []
    for ym in sorted(P.ym.unique()):
        if ym < pd.Period('2024-10'): continue
        tr, te = P[P.ym < ym], P[P.ym == ym].reset_index(drop=True); E = ice.StateRateEngine(cfg).fit(tr); r = E.predict_rates(te); sim, C = ice.simulate_slate_hierarchical(r, cfg)
        o = sim[['game_id', 'player_id', 'player_name', 'team', 'opp_team', 'game_date', 'is_defense', 'sog_total', 'sim_mu', 'exp_toi_ev', 'exp_toi_pp', 'resid_alpha']].copy()
        for k in range(1, 7): o[f'p{k}'] = [float((C[i] >= k).mean()) for i in o.index]
        out.append(o); say(tag, ym, len(te), 'said', round(o.sim_mu.mean(), 3), 'actual', round(o.sog_total.mean(), 3))
    return pd.concat(out)
A = walk(spine, sk, 'as written')
m = sk.merge(spine[['game_id', 'player_id', 'sog_total', 'pp5']], on=['game_id', 'player_id'], how='right').fillna(0); fen = m.ev_fen + m.pp_fen; m['pp_sog'] = m.pp5; m['ev_sog'] = m.sog_total - m.pp5; m['pp_fen'] = np.minimum(np.maximum(m.pp_fen, m.pp5), fen.clip(lower=m.pp5)); m['ev_fen'] = np.maximum(fen - m.pp_fen, m.ev_sog)
osim = ice.IceEdgeV3Config(ot_rate_mult=0.0); cfg = osim                                         # overtime is already inside even-strength minutes and shots
B = walk(spine, m[['game_id', 'player_id', 'ev_sog', 'ev_fen', 'pp_sog', 'pp_fen', 'ot_sog']], 'bugs fixed')
b = pd.DataFrame([dict(game_id=int(q[0]['g']), player_id=int(q[0]['p']), mu=q[1] * (1.0036 if q[0]['h'] else .9645), l10=q[3], hr2=sum(x > 1.5 for x in q[4]) / len(q[4])) for q in bench.run(80, 5, 150, .4, 1)])
X = A.merge(B[['game_id', 'player_id', 'sim_mu'] + [f'p{k}' for k in range(1, 7)]], on=['game_id', 'player_id'], suffixes=('_a', '_b')).merge(b, on=['game_id', 'player_id'])
nb = lambda mu, k, r=20.: nbinom.sf(k - 1, r, r / (r + np.maximum(mu, .05)))
for k in range(1, 7): X[f'p{k}_m'] = nb(X.mu, k); X[f'p{k}_x'] = nb(np.sqrt(X.mu * X.sim_mu_b), k)
X = X[X.mu >= 1.2].copy(); X['k'] = np.where(X.mu < 2.1, 2, np.where(X.mu < 3.1, 3, 4)); ll = lambda p, y: float(-np.mean(np.where(y, np.log(np.clip(p, 1e-4, 1)), np.log(np.clip(1 - p, 1e-4, 1)))))
for nm, lo, hi in (('2024-25 (tuning season)', '2024-10', '2025-06'), ('2025-26', '2025-10', '2026-06'), ('2026-27', '2026-09', '2027-01')):
    q = X[(X.game_date >= lo) & (X.game_date < hi)]; y = (q.sog_total >= q.k).values; say(f'== {nm} n={len(q)} actual mean {q.sog_total.mean():.3f}, over rate {y.mean():.4f}')
    for t, c in (('ICE-EDGE as written', 'a'), ('ICE-EDGE bugs fixed', 'b'), ('benchmark', 'm'), ('benchmark + fixed ICE average', 'x')):
        pr = np.select([q.k == 2, q.k == 3], [q[f'p2_{c}'], q[f'p3_{c}']], q[f'p4_{c}']); mu = {'a': q.sim_mu_a, 'b': q.sim_mu_b, 'm': q.mu, 'x': np.sqrt(q.mu * q.sim_mu_b)}[c]; hi_ = pr >= .55; lo_ = pr <= .35
        se = np.std((np.where(y, -np.log(pr.clip(1e-4, 1)), -np.log((1 - pr).clip(1e-4, 1))) - (lambda z: np.where(y, -np.log(z), -np.log(1 - z)))(np.select([q.k == 2, q.k == 3], [q.p2_m, q.p3_m], q.p4_m)))) / np.sqrt(len(q))
        print(f'   {t:32s} log loss {ll(pr, y):.5f} (+-{se:.5f} vs benchmark)  mean said {mu.mean():.3f}  over: said {pr.mean():.4f}  | 55%+: said {pr[hi_].mean():.3f} hit {y[hi_].mean():.3f} n={hi_.sum()} | 35%-: said {pr[lo_].mean():.3f} hit {y[lo_].mean():.3f} n={lo_.sum()}')
X[X.game_date >= '2025-10-01'].drop(columns=['hr2']).round(4).to_csv('/tmp/preds.csv.gz', index=False)
