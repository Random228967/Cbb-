# Fits the live projection's extra signals on 2023-24 + 2024-25, scores them on later seasons, checks that the nightly file gives the same number as the backtest, and saves projections.
import sys, gzip, csv, json, math; sys.path.insert(0, 'auto'); import nhl_sog as n, numpy as np
raw = {y: n.rows_from(open(f'/tmp/mp/{y}.zip', 'rb').read(), y) for y in (2022, 2023, 2024, 2025, 2026)}; A = [g for v in raw.values() for g in v]; say = lambda *a: print('RES', *a, flush=True)
def nll(y, m, r=20.): lg = np.vectorize(math.lgamma); return -np.mean(lg(y + r) - lg(r) - lg(y + 1) + r * np.log(r / (r + m)) + y * np.log(m / (r + m)))
n.SIG = [0] * 9; M = n.build(list(A), True); m0 = np.array([x[1] for x in M.X]); X = np.array([x[2] for x in M.X], float); y = np.array([x[0]['all'][1] for x in M.X]); Y = np.array([x[0]['y'] for x in M.X]); ok = m0 >= 1.2; tr = ok & np.isin(Y, (2023, 2024)); w = np.zeros(9)
for _ in range(12): m = m0[tr] * np.exp(X[tr] @ w); H = (X[tr] * (m / (1 + m / 20))[:, None]).T @ X[tr]; w += np.linalg.solve(H, X[tr].T @ ((y[tr] - m) / (1 + m / 20)))
say('weights', np.round(w, 4).tolist(), 't', np.round(w / np.sqrt(np.diag(np.linalg.inv(H))), 1).tolist())
for yy in (2025, 2026): h = ok & (Y == yy); say(yy, h.sum(), 'without', round(nll(y[h], m0[h]), 5), 'with', round(nll(y[h], m0[h] * np.exp(X[h] @ w)), 5))
n.SIG = np.round(w, 4).tolist(); rows = []
for ys in ((2024, 2025), (2025, 2026)):
    M = n.build([g for q in ys for g in raw[q]], True); H = {}; 
    rows += [(g['d'], g['p'], g['nm'], g['t'], g['o'], int(g['h']), g['all'][1], mu, g['y']) for g, a, x, mu in M.X if g['y'] == ys[1]]
D = sorted({r[0] for r in rows}); ad = {}; dd = {}
for r in rows:
    if r[7] >= 1.2: q = dd.setdefault(r[0], [0, 0]); q[0] += r[6]; q[1] += r[7]
for d in D: c = str(n.dt.date.fromisoformat(d) - n.dt.timedelta(45)); q = [v for k, v in dd.items() if c <= k < d]; ad[d] = (sum(v[0] for v in q) + 3000) / (sum(v[1] for v in q) + 3000)
with gzip.open('research/nhl_sog/live_mu.csv.gz', 'wt') as f: c = csv.writer(f); c.writerow('d pid name t o h shots mu'.split()); [c.writerow([*r[:7], round(r[7] * ad[r[0]], 4)]) for r in rows if r[7] > .7]
ref = {(r[0], r[1]): r[7] * ad[r[0]] for r in rows}; e = []
for d in ('2025-12-06', '2026-11-14', '2026-12-29'):
    Yy = 2026 if d > '2026-09' else 2025; RT = json.loads(json.dumps(n.ratings(n.build([g for q in (Yy - 1, Yy) for g in raw[q] if g['d'] < d]), Yy, d + 'T12:00Z'))); G = [g for g in raw[Yy] if g['d'] == d]; now = {int(g['p']) for g in G}; tm = {g['t'] for g in G}; pl = {p['id']: p for p in RT['players']}
    inj = dict(ids={c['id'] for t in tm for c in RT['lineups'][t] if c['id'] not in now}, names=set())
    for g in G:
        p = pl.get(int(g['p']))
        if p and p['t'] == g['t'] and ref[(d, g['p'])] > 1: h, a = (g['t'], g['o']) if g['h'] else (g['o'], g['t']); e.append(n.project(p, h, a, d, RT, inj) / ref[(d, g['p'])])
say('nightly file vs backtest, ratio: middle', round(float(np.median(e)), 4), 'worst', round(min(e), 3), round(max(e), 3), len(e))
import ast; json.dump(n.SIG, open('research/nhl_sog/sig.json', 'w'))
