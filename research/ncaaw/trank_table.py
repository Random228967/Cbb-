# Builds the current table (T-Rank's columns, our numbers). Usage: python3 trank_table.py OUT.csv ; needs /tmp/tr/{2024..2027}.txt, teams.json, flags.txt
import sys, os, json; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from trank_style import *
RHO, G0, EXP = .8, 4, 11.5
pr = None
for y in (2024, 2025, 2026):
    g, t, _ = load(y); r = fit(g, t, g.date.max(), pr, G0 if pr else 0); pr = as_prior(r, t, RHO)
g, t, nm = load(2027); F = pd.read_csv('/tmp/tr/flags.txt', header=None, usecols=range(5), names=['gid', 'd', 'neu', 'per', 'done'] + list('xy')).drop_duplicates('gid').set_index('gid')
g['neu'] = g.gid.map(F.neu).fillna(0).astype(bool); ot = (g.gid.map(F.per).fillna(4) - 4).clip(lower=0)
g['reg'] = g.poss * 40 / (40 + 5 * ot); print('games', len(g), 'neutral', int(g.neu.sum()), 'OT', int((ot > 0).sum()), 'not in ESPN flags', int((~g.gid.isin(F.index)).sum()), 'through', g.date.max().date())
asof = g.date.max() + pd.Timedelta(days=1)
O, D, _, m, _ = fit(g, t, asof, pr, G0); g2 = g.copy(); g2['poss'] = g.reg; _, _, T, _, mt = fit(g2, t, asof, pr, G0)
X = pd.DataFrame(dict(tid=t, Team=[nm[i] for i in t], AdjOE=O * m, AdjDE=D * m, AdjT=T * mt)).set_index('tid'); X['Barthag'] = X.AdjOE**EXP / (X.AdjOE**EXP + X.AdjDE**EXP)
cf = json.load(open('/tmp/tr/teams.json')); CN = json.loads(os.environ.get('CONF', '{}')); X['Conf'] = [CN.get(cf.get(str(i), ['', ''])[1], cf.get(str(i), ['', ''])[1]) for i in X.index]
S = lambda k, i, own: g.loc[g['tid_h' if own else 'tid_a'] == i, k + '_h'].sum() + g.loc[g['tid_a' if own else 'tid_h'] == i, k + '_a'].sum()
def side(i, own): return {k: float(g.loc[g.tid_h == i, k + ('_h' if own else '_a')].sum() + g.loc[g.tid_a == i, k + ('_a' if own else '_h')].sum()) for k in 'pts fgm fga tpm tpa ftm fta orb drb tto'.split()}
bub = X.Barthag.sort_values(ascending=False).iloc[44]; R = []
for i in X.index:
    a, b = side(i, 1), side(i, 0); q = g[(g.tid_h == i) | (g.tid_a == i)]; ps = q.poss.sum(); w = int((((q.tid_h == i) & (q.pts_h > q.pts_a)) | ((q.tid_a == i) & (q.pts_a > q.pts_h))).sum()); xp = 0
    OB, DB = X.AdjOE.sort_values(ascending=False), 0
    for r in q.itertuples():
        home = 0 if r.neu else (.014 if r.tid_h == i else -.014); opp = r.tid_a if r.tid_h == i else r.tid_h; k = ((1 + home) / (1 - home))**(EXP); ob = X.Barthag[opp]; o1 = bub / (1 - bub) * k * k; o2 = ob / (1 - ob); xp += o1 / (o1 + o2)
    f = lambda a, b: dict(eFG=(a['fgm'] + .5 * a['tpm']) / a['fga'], TO=a['tto'] / ps, OR=a['orb'] / (a['orb'] + b['drb']), FTR=a['fta'] / a['fga'], P2=(a['fgm'] - a['tpm']) / (a['fga'] - a['tpa']), P3=a['tpm'] / a['tpa'], R3=a['tpa'] / a['fga'])
    u, v = f(a, b), f(b, a); R.append(dict(tid=i, G=len(q), W=w, L=len(q) - w, **{'EFG%': u['eFG'], 'EFGD%': v['eFG'], 'TOR': u['TO'], 'TORD': v['TO'], 'ORB': u['OR'], 'DRB': v['OR'], 'FTR': u['FTR'], 'FTRD': v['FTR'], '2P%': u['P2'], '2P%D': v['P2'], '3P%': u['P3'], '3P%D': v['P3'], '3PR': u['R3'], '3PRD': v['R3']}, WAB=w - xp))
Y = pd.DataFrame(R).set_index('tid'); pc = [c for c in Y.columns if c not in ('G', 'W', 'L', 'WAB')]; Y[pc] = (Y[pc] * 100).round(1); X = X.join(Y).sort_values('Barthag', ascending=False); X.insert(0, 'Rk', range(1, len(X) + 1)); X['Rec'] = X.W.astype(str) + '-' + X.L.astype(str)
X = X[['Rk', 'Team', 'Conf', 'G', 'Rec', 'AdjOE', 'AdjDE', 'Barthag'] + pc + ['AdjT', 'WAB']]; X[['AdjOE', 'AdjDE', 'AdjT', 'WAB']] = X[['AdjOE', 'AdjDE', 'AdjT', 'WAB']].round(1); X['Barthag'] = X.Barthag.round(4); X = X.rename(columns={'AdjT': 'Adj T.'})
print('average efficiency %.1f, tempo %.1f' % (m, mt)); X.to_csv(sys.argv[1], index=False); print(X.head(25).to_string(index=False)); print('dup names', X.Team[X.Team.duplicated()].tolist())
