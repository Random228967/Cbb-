# LATE1 (Dec 31 2026; rule in EXPLORATION_LOG.md): why do prop bets under 2 h before tip do worse? Usage: python3 research/model_study/late_props.py <history.json made from the saved versions of fp_today.json>
import sys, os, json, re, io, contextlib, collections, bisect, datetime as dt
from zoneinfo import ZoneInfo
HF = sys.argv[1]; sys.argv = [sys.argv[0], '/tmp/od/papi_props']; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import why_props as W
T = lambda s: dt.datetime.fromisoformat(s.replace('Z', '+00:00')).timestamp(); H = json.load(open(HF)); V = collections.defaultdict(list)
for h in H:
    for r in h['rows']: V[(r['ev'], W.cn(r['p']), r['mk'], r['side'])].append((T(h['at']), r))
rule = lambda r: r['line'] >= 3 and (r['edge'] or 0) >= .35 and r['gap'] >= .2 and r['min'] >= 20 and r['nb'] >= 4
INJ = re.compile('uestionable|new absence|injury news|just ruled|newly out|ESPN injury', re.I)
rows = []
for r in W.X:
    p = r['p']; at = T(p.get('user_placed_at') or p['logged_at']); v = [x for x in V.get((p['event_id'], W.cn(p['player']), p['mk'], p['side']), []) if x[0] <= at + 60]
    early = [x for x in v if x[0] < at - 600 and rule(x[1])]
    if not H or at < T(H[0]['at']): lab = 'no history'
    elif any(x[1]['st'] == 'wait' and INJ.search(x[1]['why']) for x in early): lab = 'held for injury'
    elif any(x[1]['st'] == 'now' or not x[1]['st'] and x[0] < T('2026-12-18T15:14:00Z') for x in early): lab = 'already bet now earlier'
    elif any(x[1]['st'] == 'wait' for x in early): lab = 'held for price'
    else: lab = 'new late'
    f = early[0] if early else None; r['lab'] = lab; r['seen'] = (at - f[0]) / 3600 if f else None
    r['slip'] = 100 * (1 / r['pr'] - 1 / W.dec(f[1]['price'])) if f and f[1]['price'] and f[1]['line'] == r['L'] else None; r['lmove'] = ((r['L'] - f[1]['line']) * (1 if r['j'] == 0 else -1)) if f else None
    r['why'] = next((x[1]['why'] for x in early if INJ.search(x[1]['why'])), ''); r['noted'] = any(INJ.search(x[1]['fyi'] or '') or x[1]['fyi'] for x in v[-1:])
    rows.append(r)
late, mid, erl = [r for r in rows if r['h'] < 2], [r for r in rows if 2 <= r['h'] < 6], [r for r in rows if r['h'] >= 6]
print('L1 labels, under 2 h:', dict(collections.Counter(r['lab'] for r in late)), '| 2-6 h:', dict(collections.Counter(r['lab'] for r in mid)), '| 6+ h:', dict(collections.Counter(r['lab'] for r in erl)))
print('L2'); W.line('6+ h before tip', erl); W.line('2-6 h', mid); W.line('under 2 h', late)
for l in ('held for injury', 'held for price', 'already bet now earlier', 'new late', 'no history'):
    q = [r for r in late if r['lab'] == l]; W.line(f'under 2 h: {l}', q)
    s = [r['slip'] for r in q if r['slip'] is not None]; print(f"      {sum(r['w'] > 0 for r in q)}-{sum(r['w'] < 0 for r in q)} {sum(r['w'] for r in q):+.1f}u; same line, chance paid vs first sight {sum(s)/len(s) if s else 0:+.1f} pts (n={len(s)}); line now worse for us {sum((r['lmove'] or 0) > 0 for r in q)}, better {sum((r['lmove'] or 0) < 0 for r in q)}")
W.line('under 2 h: every other late bet', [r for r in late if r['lab'] != 'held for injury']); W.line('held for injury, any hour', [r for r in rows if r['lab'] == 'held for injury'])
print('  by day, under 2 h:', {d: f"{sum(r['w']>0 for r in late if r['d']==d)}-{sum(r['w']<0 for r in late if r['d']==d)}" for d in sorted({r['d'] for r in late})})
print('  by side/stat, under 2 h:', {(('Over', 'Under')[j], s): f"{sum(r['w']>0 for r in late if (r['j'],r['s'])==(j,s))}-{sum(r['w']<0 for r in late if (r['j'],r['s'])==(j,s))}" for j in (0, 1) for s in 'PRA'})
for r in sorted(late, key=lambda r: r['d']): print('   ', r['d'], r['p']['player'], r['p']['side'], r['L'], r['s'], 'W' if r['w'] > 0 else 'L', f"{r['h']:.1f}h", r['lab'], '|', r['why'][:70])
json.dump([[r['d'], r['lab'], r['h'], r['w']] for r in rows], open('/tmp/late.json', 'w'))
print('L3 BIGGER SAMPLE: app rule in the replay, Oct 20 - Dec 30, looks under 2 h, first such look per prop')
Q = [r for r in json.load(open('/tmp/why.json')) if r['d'] >= '2026-10-20' and r['h'] < 2 and r['w'] is not None]; Q.sort(key=lambda r: -r['h']); seen, U = set(), []
for r in Q:
    k = (r['g'], r['p'], r['s'], r['j'])
    if k not in seen: seen.add(k); U.append(r)
NY = ZoneInfo('America/New_York'); tmof = lambda n, d: next((W.TM.get(W.fps[x][n][1]) for x in reversed([y for y in W.days if y <= d][-12:]) if n in W.fps[x]), None); mins = lambda n, d: max([W.fps[x][n][6] or 0 for x in [y for y in W.days if y <= d][-10:] if n in W.fps[x]] or [0])
N = {}
for d in {r['d'] for r in U}:
    f = f'/tmp/od/inj_hist/{d}.json'
    if not os.path.exists(f): continue
    hist = collections.defaultdict(list); [hist[W.cn(p)].append((m, b)) for m, p, a, b in json.load(open(f))['ch']]; N[d] = [(n, tmof(n, d), h) for n, h in hist.items() if mins(n, d) >= 20]
play = {}
for d in N: play[d] = {W.cn(b[2]) for b in json.load(open(f'{W.D}/box/{d}.json')) if b[7]}
for r in U:
    r['inj'] = None
    if r['d'] not in N: continue
    tip = dt.datetime.fromisoformat(r['tip'].replace('Z', '+00:00')).astimezone(NY); m = tip.hour * 60 + tip.minute - r['h'] * 60; r['inj'] = 'none'
    for n, t, h in N[r['d']]:
        if t != r['tm'] or n == r['p']: continue
        q = [x for x in h if x[0] <= m - 1]
        if any(b == 'Questionable' for _, b in q): r['inj'] = 'played' if n in play[r['d']] else 'sat'; break
R = [r for r in U if r['inj']]; print('  props', len(U), 'with injury reports', len(R))
W.line('(a) teammate was questionable', [r for r in R if r['inj'] != 'none']); W.line('    no questionable teammate', [r for r in R if r['inj'] == 'none'])
for i in ('played', 'sat'):
    for j in (0, 1): W.line(f"      he {i}: our {('Over', 'Under')[j]}s", [r for r in R if r['inj'] == i and r['j'] == j])
W.line('(b) already passed at an earlier look', [r for r in U if not r['first']]); W.line('    passed only late', [r for r in U if r['first']])
W.line('(c) price had moved 2+ pts against us', [r for r in U if (r['mvs'] or 0) <= -.02]); W.line('    2+ pts our way', [r for r in U if (r['mvs'] or 0) >= .02]); W.line('    about the same', [r for r in U if r['mvs'] is not None and abs(r['mvs']) < .02])
