# The finished paper-test code against (1) the benchmark's numbers and (2) 36 real priced games, using only games before each date.
import sys, json, gzip, csv, collections, itertools; sys.path.insert(0, 'auto'); import nhl_sog as n, datetime as dt
raw = {y: n.rows_from(open(f'/tmp/mp/{y}.zip', 'rb').read(), y) for y in (2024, 2025, 2026)}
S = json.load(open('research/nhl_sog/odds_sample.json')); T = collections.defaultdict(lambda: collections.defaultdict(lambda: collections.defaultdict(list)))
for d, h, a, b, p, l, s, o in S: T[d][(h, a)][b].append(dict(name=s, description=p, point=l, price=o))
ref = {(r['game_date'][:10], int(r['player_id'])): float(r['mu']) for r in csv.DictReader(gzip.open('research/nhl_sog/preds.csv.gz', 'rt'))}
D = dict(picks=[], obs=[], compare=dict(n=0, market=0., model=0.)); Z = collections.Counter(); df = []
for d in sorted(T):
    y = int(d[:4]) - (int(d[5:7]) < 9); M = n.build([g for s in (y - 1, y) for g in raw[s] if g['d'] < d]); RT = n.ratings(M, y, d); m = {p['id']: p for p in RT['players']}
    for g in raw[y]:
        if g['d'] == d and int(g['p']) in m and (d, int(g['p'])) in ref: df.append(m[int(g['p'])]['mu'] * RT['teams'].get(g['o'], 1) * (n.HOME if g['h'] else n.AWAY) / ref[(d, int(g['p']))])
    for (h, a), B in T[d].items():
        N, O, s = n.look(dict(id=d + h, home_team=h, away_team=a, commence_time=d + 'T23:30:00Z', bookmakers=[dict(key=b, markets=[dict(key='player_shots_on_goal', outcomes=o)]) for b, o in B.items()]), RT, set(), d); D['picks'] += N; D['obs'] += O; Z.update(s)
    print('RES', d, 'through', RT['through'], 'drift', RT['adj'], 'players', len(m), 'picks', len(D['picks']))
df.sort(); print('RES two-season build vs five-season benchmark, ratio middle', round(df[len(df) // 2], 3), '5%-95%', round(df[len(df) // 20], 3), round(df[-len(df) // 20], 3), len(df))
k = len(D['obs']); n.grade(D, [g for s in (2025, 2026) for g in raw[s]], '2026-12-31'); C = D['compare']; print('RES skipped', dict(Z)); print('RES record', D['record'], 'void', sum(p['status'] == 'VOID' for p in D['picks']), 'overs', sum(p['side'] == 'Over' for p in D['picks'])); print('RES compare', C['n'], 'of', k, 'market', round(C['market'] / C['n'], 5), 'model', round(C['model'] / C['n'], 5)); print('RES mean edge', round(sum(p['edge'] for p in D['picks']) / len(D['picks']), 4))
