# O2 (pre-registered): does our own line raise the win rate of AGREE bets? Needs own_ncaab.pkl, hist_cands.pkl, /tmp/od.
import re, math
import numpy as np, pandas as pd
R = pd.read_pickle('/tmp/model/own_ncaab.pkl')
H = pd.read_pickle('/tmp/model/hist_cands.pkl'); H = H[H.lg == 'basketball_ncaab'].copy()
def norm(x):
    n = str(x or '').lower(); n = re.sub(r"['’.]", '', n).replace('&', ' and '); n = re.sub(r'[^a-z0-9 ]', ' ', n)
    n = re.sub(r'\b(saint|state|st)\b', 'st', n); return re.sub(r'\s+', ' ', n).strip()
def hit(a, b):
    x, y = norm(a), norm(b); return len(x) >= 3 and len(y) >= 3 and (x == y or x.startswith(y + ' ') or y.startswith(x + ' '))
Phi = lambda z: 0.5 * (1 + math.erf(z / math.sqrt(2)))
games = H.drop_duplicates('gid')[['gid', 'home', 'away', 'start']]
link = {}
for x in games.itertuples():
    c = R[(R.date - x.start).abs() <= pd.Timedelta(hours=12)]
    m = c[[hit(a, x.home) and hit(b, x.away) for a, b in zip(c.home, c.away)]]; sw = False
    if m.empty: m = c[[hit(a, x.away) and hit(b, x.home) for a, b in zip(c.home, c.away)]]; sw = True
    if len(m) == 1:
        g = m.iloc[0]; link[x.gid] = ((-g.own_m if sw else g.own_m), g.own_t, g.nobs)
print('AGREE-table games linked', len(link), 'of', len(games))
H = H[H.gid.isin(link)].copy()
H['om'] = H.gid.map(lambda k: link[k][0]); H['ot'] = H.gid.map(lambda k: link[k][1]); H['nobs'] = H.gid.map(lambda k: link[k][2])
def pm(r):
    if r.mk == 'spreads':
        return Phi((r.om + r.line) / 11) if r.side == 0 else Phi((-r.om + r.line) / 11)
    if r.mk == 'totals':
        return Phi((r.ot - r.line) / 17) if r.side == 0 else Phi((r.line - r.ot) / 17)
    return Phi(r.om / 11) if r.side == 0 else 1 - Phi(r.om / 11)
H['p_own'] = H.apply(pm, axis=1)
A = H[(H.ev >= 0.02) & (H.ev_cons >= 0.01) & (H.nobs >= 3)].sort_values('at').drop_duplicates(['gid', 'mk', 'book', 'side'])
A = A[A.res != 0.5]
A['own'] = np.where(A.p_own >= 0.5, 'model agrees', 'model disagrees')
# for MLs "agree" = our win prob >= the bet's no-vig Pinnacle prob would be stricter; pre-registered rule is >= 0.5 for spreads/totals only
S = A[A.mk != 'h2h']
f = lambda g: pd.Series(dict(n=len(g), win=g.res.mean().round(3), roi=g.pnl.mean().round(3), clv=g.clv.mean().round(4)))
print('\nO2 AGREE spreads+totals:'); print(S.groupby(['season', 'own']).apply(f))
print('\nby market:'); print(S.groupby(['mk', 'own']).apply(f))
M = A[A.mk == 'h2h'].copy(); M['own'] = np.where(M.p_own >= M.P, 'model >= Pinnacle', 'model < Pinnacle')
print('\nmoneylines (descriptive, own prob vs Pinnacle no-vig):'); print(M.groupby(['season', 'own']).apply(f))
A.to_pickle('/tmp/model/agree_own.pkl')
