# Benchmark for player shots on goal: how well can a simple, honest projection do, using only what was known before each game?
# Data: MoneyPuck.com game-by-game skater files (credit MoneyPuck.com; free for non-commercial use). Raw files are never committed.
# Settings are chosen on 2023-24 + 2024-25 only. 2025-26 and 2026-27 are scored once at the end.
import csv, io, zipfile, sys, math, itertools, collections, os
D = os.environ.get('MP','/tmp/mp'); SEAS = [2022, 2023, 2024, 2025, 2026]; F = float
def load(y):
    z = zipfile.ZipFile(f'{D}/{y}.zip'); n = [x for x in z.namelist() if x.endswith('.csv')][0]; G = {}
    rd = csv.DictReader(io.TextIOWrapper(z.open(n), 'utf8'))
    if y == SEAS[0]: print('columns', rd.fieldnames[:14], [c for c in rd.fieldnames if 'shotsOnGoal' in c or 'shotAttempts' in c][:8])
    for r in rd:
        s = r['situation']
        if s not in ('all', '5on4'): continue
        k = (r['gameId'], r['playerId'])
        if not (int(r['gameId']) // 10000 % 100 == 2): continue       # regular season
        g = G.setdefault(k, dict(y=y, d=r['gameDate'], g=r['gameId'], p=r['playerId'], nm=r['name'], t=r['playerTeam'], o=r['opposingTeam'], h=r['home_or_away'] == 'HOME', pos='D' if r['position'] == 'D' else 'F', pp=(0, 0, 0)))
        v = (F(r['icetime']) / 60, F(r['I_F_shotsOnGoal']), F(r['I_F_shotAttempts']))
        if s == 'all': g['all'] = v
        else: g['pp'] = v
    return [g for g in G.values() if 'all' in g and g['pos'] in 'FD' and g['all'][0] > 0]
R = []
for y in SEAS: X = load(y); print(y, len(X), 'skater games', len({g['g'] for g in X}), 'games', min(g['d'] for g in X), max(g['d'] for g in X), 'mean shots', round(sum(g['all'][1] for g in X) / len(X), 3)); R += X
R.sort(key=lambda g: (g['d'], g['g'], g['p']))
days = [list(v) for _, v in itertools.groupby(R, key=lambda g: g['d'])]
def run(hr, ht, k, w, bo, off=.5):   # half-lives (games) for rate and minutes, shrink minutes, weight on attempts, opponent strength; off = carry-over between seasons
    ar, at = .5 ** (1 / hr), .5 ** (1 / ht); P = {}; O = {}; L = collections.defaultdict(lambda: [1e-9] * 6); LO = [1e-9, 1e-9]; out = []
    for day in days:
        for g in day:                                          # predict first
            s = P.get(g['p'])
            if s and s['n'] >= 5:
                l = L[g['pos']]; c = off if s['y'] != g['y'] else 1; mu = 0
                for i in (0, 1):                               # 0 = everything except 5-on-4, 1 = 5-on-4
                    T, S, A = (x * c for x in s['r'][i]); lt, ls, la = l[3 * i:3 * i + 3]; kk = k if i == 0 else k / 4
                    base = ls / lt; own = (1 - w) * S + w * A * ls / la; mu += (own + kk * base) / (T + kk) * s['m'][i] / s['w']
                o = O.get(g['o'], [0, 0]); f = ((o[0] + 15) / (o[1] + 15)) ** bo
                tot = s['tot']; l10 = s['last'][-10:]
                out.append((g, mu * f, tot[0] / tot[1], sum(l10) / len(l10), l10))
        TA = collections.Counter()
        for g in day:                                          # then learn
            s = P.setdefault(g['p'], dict(n=0, y=g['y'], r=[[0, 0, 0], [0, 0, 0]], m=[0, 0], w=0, tot=[0, 0], last=[]))
            if s['y'] != g['y']: s['r'] = [[x * off for x in q] for q in s['r']]; s['m'] = [x * off for x in s['m']]; s['w'] *= off; s['tot'] = [s['tot'][0] / s['tot'][1] * 5, 5]; s['y'] = g['y']
            ev = tuple(a - b for a, b in zip(g['all'], g['pp']))
            for i, v in enumerate((ev, g['pp'])):
                s['r'][i] = [x * ar + z for x, z in zip(s['r'][i], v)]; s['m'][i] = s['m'][i] * at + v[0]
                for j in range(3): L[g['pos']][3 * i + j] += v[j]
            s['w'] = s['w'] * at + 1; s['n'] += 1; s['tot'][0] += g['all'][1]; s['tot'][1] += 1; s['last'].append(g['all'][1]); TA[(g['t'], g['o'])] += g['all'][1]
        for (t, o), n in TA.items(): LO[0] += n; LO[1] += 1
        for (t, o), n in TA.items(): q = O.setdefault(o, [0, 0]); O[o] = [q[0] * .97 + n / (LO[0] / LO[1]), q[1] * .97 + 1]
    return out
lg = math.lgamma
def nb(x, m, r): return math.exp(lg(x + r) - lg(r) - lg(x + 1) + r * math.log(r / (r + m)) + x * math.log(m / (r + m)))
def po(x, m): return math.exp(-m + x * math.log(m) - lg(x + 1))
def over(m, line, r=None): return 1 - sum(nb(x, m, r) if r else po(x, m) for x in range(int(line + .5)))
def nll(rows, col, sc=1, r=None): return -sum(math.log(max(1e-9, nb(int(q[0]['all'][1]), max(.05, q[col] * sc), r) if r else po(int(q[0]['all'][1]), max(.05, q[col] * sc)))) for q in rows) / len(rows)
split = lambda o, Y: [q for q in o if q[0]['y'] in Y and q[1] >= 1.2]   # players who get a shots prop
def main():
    best = None
    for hr, ht, k, w, bo in [(a, b, c, d, e) for a in (20, 40, 80) for b in (5, 10) for c in (150, 400) for d in (0, .4, .7) for e in (0, .5, 1)]:
        pass_ = [q for q in run(hr, ht, k, w, bo) if q[0]['y'] in (2023, 2024) and q[2] >= 1.2]   # same players for every setting
        v = nll(pass_, 1); 
        if best is None or v < best[0]: best = (v, (hr, ht, k, w, bo)); print('best so far', round(v, 5), best[1], len(pass_), flush=True)
    out = run(*best[1]); tr = split(out, (2023, 2024)); act = lambda q: q[0]['all'][1]
    hf = {h: sum(map(act, [q for q in tr if q[0]['h'] == h])) / sum(q[1] for q in tr if q[0]['h'] == h) for h in (True, False)}; print('home/away factors', hf)
    out = [(q[0], q[1] * hf[q[0]['h']], *q[2:]) for q in out]; tr = split(out, (2023, 2024))
    r = min((3, 5, 7, 10, 15, 20, 30, 60, 200), key=lambda r: nll(tr, 1, 1, r)); print('spread setting r', r)
    for nm, Y in (('train 23-25', (2023, 2024)), ('HOLDOUT 2025-26', (2025,)), ('HOLDOUT 2026-27', (2026,))):
        q = split(out, Y); print('\n==', nm, len(q), 'player games; projected', round(sum(x[1] for x in q) / len(q), 3), 'actual', round(sum(map(act, q)) / len(q), 3))
        print('log loss (lower is better): model NB', round(nll(q, 1, 1, r), 5), '| model Poisson', round(nll(q, 1), 5), '| season average Poisson', round(nll(q, 2), 5), '| last-10 average Poisson', round(nll([x for x in q if x[3] > 0], 3), 5))
        for ln in (1.5, 2.5, 3.5):
            z = [x for x in q if abs(x[1] - ln) < .9]; y = [act(x) > ln for x in z]; b = lambda P: round(sum((p - a) ** 2 for p, a in zip(P, y)) / len(y), 5)
            print(' line', ln, 'n', len(z), 'over hit', round(sum(y) / len(y), 3), 'Brier: model', b([over(x[1], ln, r) for x in z]), 'Poisson', b([over(x[1], ln) for x in z]), 'season avg', b([over(max(.05, x[2]), ln) for x in z]), 'last-10 hit rate', b([sum(v > ln for v in x[4]) / len(x[4]) for x in z]), 'always the average', b([sum(y) / len(y)] * len(y)))
        B = collections.defaultdict(lambda: [0, 0, 0])
        for x in q:
            ln = 1.5 if x[1] < 2.1 else 2.5 if x[1] < 3.1 else 3.5; p = over(x[1], ln, r); c = B[round(p * 20) / 20]; c[0] += 1; c[1] += p; c[2] += act(x) > ln
        print(' calibration (said / happened / n):', '  '.join(f'{100*c[1]/c[0]:.1f}/{100*c[2]/c[0]:.1f}/{c[0]}' for _, c in sorted(B.items()) if c[0] > 100))

if __name__ == '__main__': main()
