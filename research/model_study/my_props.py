# The user's REAL NBA props: book export (dollars) + props ticked in the app that the export lacks. By stat, side, line, price, source. Usage: python3 research/model_study/my_props.py
import runpy, sys, io, contextlib, re, datetime as dt, collections, random, json
random.seed(9)
g = runpy.run_path('research/model_study/real_money_match.py', run_name='r'); B, fp, et = g['B'], g['fp'], g['et']
dec = lambda o: 1 + o / 100 if o > 0 else 1 + 100 / -o; D = dt.date.fromisoformat; R = []; used = {id(b['m']) for b in B if b['m']}
def stat(s):
    s = s.lower(); return 'Rebounds' if 'reb' in s else 'Assists' if 'assist' in s else 'Threes' if 'three' in s or '3-p' in s or '3pt' in s else 'Points' if 'point' in s else 'Other'
pool = [b for b in B if b['type'] == 'Player props' and b['sport'] == 'NBA']
for b in pool:
    if b['result'] not in 'WL': continue
    s = b['selection']; p = b['m']; l = re.search(r'(\d+\.?\d*)\s*\+?', re.sub(r'\(.*', '', s)); st = stat(s)
    if 'Nurkic' in s and 'Over 7.5' in s: st = 'Points'   # export says Assists; the app tick and the line say points
    if 'Over 12.5 (Actual' in s: st = 'Points'
    R.append(dict(d=b['date'], w=b['result'] == 'W', net=b['net'], stk=b['wager'], o=b['odds'], st=st, side='Under' if 'under' in s.lower() else 'Over' if ('over' in s.lower() or '+' in s) else '?', L=float(l[1]) if l else None, book=b['book'], boost=bool(b['boost']), src='export', pm=(p or {}).get('p_market'), sel=s, edge=((p or {}).get('mine') or {}).get('edge'), gap=(p or {}).get('gap')))
seen = set(); left = [b for b in pool if b['m'] is None]
for p in fp:
    if not p.get('user_placed') or id(p) in used or p['status'] not in ('WIN', 'LOSS') or p.get('sport') == 'NFL': continue
    k = (p['event_id'], p['player'], p['mk'], p['side'])
    if k in seen: continue
    seen.add(k); day = et(p['commence_time']); ln = p['player'].replace(' Jr.', '').split()[-1].lower(); h = [b for b in left if ln in b['selection'].lower() and abs((D(b['date']) - D(day)).days) <= 2]
    if h: left.remove(h[0]); continue
    o = (p.get('mine') or p['best'])['price']; stk = p.get('stake_usd') or 20
    R.append(dict(d=day, w=p['status'] == 'WIN', net=round((dec(o) - 1) * stk if p['status'] == 'WIN' else -stk, 2), stk=stk, o=o, st=stat(p['mk'].replace('threes', 'three')), side=p['side'], L=p['line'], book=(p.get('mine') or p['best'])['book'], boost=False, src='app tick', pm=p.get('p_market'), sel=f"{p['player']} {p['side']} {p['line']}", edge=(p.get('mine') or {}).get('edge'), gap=p.get('gap')))
def line(l, X):
    if not X: return
    w = sum(r['w'] for r in X); n = len(X); need = sum(1 / dec(r['o'] or -110) for r in X) / n; net = sum(r['net'] for r in X); s = sum(r['stk'] for r in X)
    sd = (sum((1 / dec(r['o'] or -110)) * (1 - 1 / dec(r['o'] or -110)) for r in X)) ** .5; ex = need * n; sim = sum(sum(random.random() < 1 / dec(r['o'] or -110) for r in X) >= w for _ in range(4000)) / 4000
    print(f"{l:30} {w}-{n-w} {100*w/n:4.0f}% (needs {100*need:.0f}%) net ${net:+7.2f} ROI {100*net/s:+5.1f}% | chance of this or better by luck {100*sim:.0f}%")
if __name__ == '__main__':
    U = [r for r in R if not r['boost']]; print(len(R), 'props', min(r['d'] for r in R), max(r['d'] for r in R)); line('ALL', R); line('boosted', [r for r in R if r['boost']]); line('unboosted', U); line('  export', [r for r in U if r['src'] == 'export']); line('  app tick only', [r for r in U if r['src'] != 'export'])
    for key in ('st', 'side'):
        for k in sorted({r[key] for r in U}): line(k, [r for r in U if r[key] == k])
    print('-- stat x side'); C = collections.Counter((r['st'], r['side']) for r in U)
    for k, v in C.most_common(): line(' '.join(k), [r for r in U if (r['st'], r['side']) == k])
    print('-- line size (points)');
    for lo, hi in ((0, 10), (10, 15), (15, 20), (20, 60)):
        for s in ('Over', 'Under'): line(f'Points {s} {lo}-{hi}', [r for r in U if r['st'] == 'Points' and r['L'] and lo <= r['L'] < hi and r['side'] == s])
    print('-- price'); [line(l, [r for r in U if r['o'] and f(r['o'])]) for l, f in (('plus money', lambda o: o >= 100), ('-101 to -119', lambda o: -119 <= o < 100), ('-120 or shorter', lambda o: o <= -120))]
    print('-- book'); [line(b, [r for r in U if r['book'].lower() == b]) for b in ('draftkings', 'fanduel', 'fanatics')]
    print('-- week'); [line(l, [r for r in U if a <= r['d'] <= z]) for l, a, z in (('before Dec 13', '0', '2026-12-12'), ('Dec 13-16', '2026-12-13', '2026-12-16'), ('Dec 17-19', '2026-12-17', '2026-12-19'), ('Dec 20-21', '2026-12-20', '2026-12-21'))]
    print('-- winners/losers in the best cells'); json.dump(R, open('/tmp/props.json', 'w'))
