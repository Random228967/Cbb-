# Do lineup absences, power-play changes, goalies, rest and game odds improve the live projection? Weights fitted on 2023-25 only, scored on 2025-26 and 2026-27.
# Lineup rule matches what is knowable before the game: last game's skaters who are still in, everyone missing replaced by an average fill-in.
import sys, os, csv, io, json, gzip, glob, zipfile, itertools, collections, math; sys.path.insert(0, 'auto'); import nhl_sog as n, numpy as np
MP, OD = '/tmp/mp', sys.argv[1]; Y = (2022, 2023, 2024, 2025, 2026); say = lambda *a: print('RES', *a, flush=True)
R = [g for y in Y for g in n.rows_from(open(f'{MP}/{y}.zip', 'rb').read(), y)]; R.sort(key=lambda g: (g['d'], g['g'], g['p']))
GO = {}
for y in Y:
    z = zipfile.ZipFile(f'{MP}/shots_{y}.zip'); C = collections.Counter()
    for r in csv.DictReader(io.TextIOWrapper(z.open([x for x in z.namelist() if x.endswith('.csv')][0]), 'utf8')):
        if r['isPlayoffGame'] in ('0', '0.0') and float(r['shotWasOnGoal']) == 1 and r['goalieIdForShot'] and int(float(r['period'])) <= 4: C[(int(float(r['game_id'])) + (int(float(r['season'])) * 1000000 if float(r['game_id']) < 1e6 else 0), n.FIX.get(r['teamCode'], r['teamCode']), r['goalieIdForShot'])] += 1
    for (g, t, k), c in C.items():
        if c > GO.get((g, t), (0,))[0]: GO[(g, t)] = (c, k)
E = {'LA': 'LAK', 'NJ': 'NJD', 'SJ': 'SJS', 'TB': 'TBL', 'UTAH': 'UTA'}; O = {}
for f in glob.glob(f'{OD}/research/espn2/nhl/*.gz'):
    for l in gzip.open(f, 'rt'):
        e = json.loads(l); o = e.get('odds') or {}; mh, ma, t = o.get('open_ml_home') or o.get('close_ml_home'), o.get('open_ml_away') or o.get('close_ml_away'), o.get('open_total') or o.get('close_total')
        if mh and ma: a, b = n.q_(mh), n.q_(ma); dd = f"{e['day'][:4]}-{e['day'][4:6]}-{e['day'][6:]}"; O[(dd, E.get(e['home']['abbr'], e['home']['abbr']))] = (a / (a + b), t or 6); O[(dd, E.get(e['away']['abbr'], e['away']['abbr']))] = (b / (a + b), t or 6)
def run(HT, HTP):
    n.HT = HT; M = n.Model(); out = []; LG = {}; LD = {}; GK = {}; ap = .5 ** (1 / HTP); PP = {}
    for d, day in itertools.groupby(R, key=lambda g: g['d']):
        day = list(day); T = collections.defaultdict(list)
        for g in day: T[g['t']].append(g)
        for t, L in T.items():
            now = {g['p'] for g in L}; prev = LG.get(t, []); S = {}
            for pos, size, fill in (('F', 12, 9.5), ('D', 6, 14.)):
                old = [p for p in prev if M.P[p]['pos'] == pos][:size + 1]; mm = lambda p: M.P[p]['m'][0] / M.P[p]['w']; pp = lambda p: M.P[p]['m'][1] / M.P[p]['w']; tot = sum(map(mm, old)); gone = [p for p in old if p not in now]
                S[pos] = math.log(tot / max(1, tot - sum(max(0, mm(p) - fill) for p in gone))) if tot else 0
            allp = [p for p in prev]; pt = sum(M.P[p]['m'][1] / M.P[p]['w'] for p in allp); pg = sum(M.P[p]['m'][1] / M.P[p]['w'] for p in allp if p not in now); vac = min(.6, pg / pt) if pt else 0
            for g in L:
                b = M.base(g['p'], g['pos'], g['y'])
                if b is None: continue
                q = M.P[g['p']]; l = M.L[g['pos']]; ev = q['m'][0] / q['w']; pp = q['m'][1] / q['w']; k = GO.get((int(g['g']), t)); gk = GK.get(k[1], (0, 0)) if k else (0, 0); w = O.get((d, t), (.5, 6)); r1 = (n.dt.date.fromisoformat(d) - n.dt.date.fromisoformat(LD[t])).days if t in LD else 3; r2 = (n.dt.date.fromisoformat(d) - n.dt.date.fromisoformat(LD[g['o']])).days if g['o'] in LD else 3
                share = pp / max(.1, pp + ev) ; pr = PP.get(g['p'], pp); dl = math.log((pr + 1) / (pp + 1)); gap = (n.dt.date.fromisoformat(d) - n.dt.date.fromisoformat(q['last'])).days
                out.append((d, int(g['p']), g['nm'], t, g['o'], g['h'], g['pos'], g['y'], g['all'][1], b * M.opp(g['o']) * (n.HOME if g['h'] else n.AWAY), S[g['pos']], vac * (pp > .5), dl, (gk[0] + 25) / (gk[1] + 25) - 1, w[0] - .5, w[1] - 6, r1 == 1, r2 == 1, g['pos'] == 'D', gap >= 10))
        opp = {g['t']: M.opp(g['o']) * M.LO[0] / M.LO[1] for g in day}; tm = collections.Counter()
        for g in day: tm[(g['g'], g['t'])] += g['all'][1]
        for (g_, t), s in tm.items():
            k = GO.get((int(g_), t))
            if k: q = GK.get(k[1], (0, 0)); GK[k[1]] = (q[0] * .985 + s / max(15, opp[t]), q[1] * .985 + 1)
        for g in day: PP[g['p']] = PP.get(g['p'], g['pp'][0]) * ap + g['pp'][0] * (1 - ap)
        M.day(day); LG.update({t: [g['p'] for g in L] for t, L in T.items()}); LD.update({t: d for t in T})
    return out
lg = np.vectorize(math.lgamma); nll = lambda y, m, r=20.: -np.mean(lg(y + r) - lg(r) - lg(y + 1) + r * np.log(r / (r + m)) + y * np.log(m / (r + m)))
NM = ['teammates out, minutes', 'power-play mates out', 'recent power-play change', 'goalie', 'win chance', 'game total', 'tired', 'opponent tired', 'defenseman', 'back after 10+ days', 'player level']
best = None
for HT in (2, 3, 5, 8):
    o = run(HT, 1.5); X = np.array([[1, *map(float, r[10:20]), math.log(r[9])] for r in o]); y = np.array([r[8] for r in o]); mu = np.array([r[9] for r in o]); ye = np.array([r[7] for r in o]); ok = mu >= 1.2; tr = ok & np.isin(ye, (2023, 2024)); s = y[tr].sum() / mu[tr].sum(); v = nll(y[tr], mu[tr] * s); say('minutes memory', HT, 'games, tuning error', round(v, 5))
    if best is None or v < best[0]: best = (v, HT, o, X, y, mu, ye, ok, tr)
v, HT, o, X, y, mu, ye, ok, tr = best
def fit(c, tr): 
    A = X[tr][:, c]; w = np.zeros(len(c))
    for _ in range(12): m = mu[tr] * np.exp(A @ w); H = (A * (m / (1 + m / 20))[:, None]).T @ A + 1e-6 * np.eye(len(c)); w += np.linalg.solve(H, A.T @ ((y[tr] - m) / (1 + m / 20)))
    return w, np.sqrt(np.diag(np.linalg.inv(H)))
full = list(range(12)); w, se = fit(full, tr); say('kept memory', HT)
for i, nm in enumerate(NM, 1): say(f'  {nm:28s} weight {w[i]:+.3f} t={w[i]/se[i]:+.1f}')
b0, _ = fit([0], tr)
for nm, yy in (('2025-26', 2025), ('2026-27', 2026)):
    h = ok & (ye == yy); a = nll(y[h], mu[h] * np.exp(b0[0])); say(nm, 'n', h.sum(), 'live projection', round(a, 5), 'all signals', round(nll(y[h], mu[h] * np.exp(X[h] @ w)), 5))
    for i, x in enumerate(NM, 1): ww, _ = fit([0, i], tr); say(f'     only {x:28s} {1e5*(nll(y[h], mu[h]*np.exp(X[h][:, [0, i]] @ ww)) - a):+7.1f} (x0.00001, minus is better)')
json.dump(dict(HT=HT, w=w.tolist(), b0=float(b0[0]), names=['const', *NM]), open('research/nhl_sog/weights.json', 'w'))
with gzip.open('research/nhl_sog/feat.csv.gz', 'wt') as f:
    c = csv.writer(f); c.writerow(['d', 'pid', 'name', 't', 'o', 'h', 'pos', 'y', 'shots', 'mu', *[f'x{i}' for i in range(1, 11)]]); [c.writerow([round(float(v), 4) if isinstance(v, (float, np.floating, bool, np.bool_)) else v for v in r]) for r in o if r[7] >= 2025 and r[9] >= .8]
