# WHY1 (Dec 31 2026; plan in EXPLORATION_LOG.md): is there a reason the placed NBA props win? Usage: python3 research/model_study/why_props.py [papi_props dir]
import sys, os, json, gzip, glob, re, math, random, unicodedata, collections, datetime as dt, statistics as st
D = sys.argv[1] if len(sys.argv) > 1 else '/tmp/od/papi_props'; HERE = os.path.dirname(os.path.abspath(__file__)); REPO = HERE + '/../..'
pn = lambda x: re.sub(r'\s+', ' ', re.sub(r'\b(jr|sr|ii|iii|iv)\b', '', re.sub(r'[^a-z ]', '', ''.join(c for c in unicodedata.normalize('NFD', x) if not unicodedata.combining(c)).lower()))).strip()
AL = {'nic claxton': 'nicolas claxton', 'herb jones': 'herbert jones', 'bub carrington': 'carlton carrington'}; cn = lambda x: AL.get(pn(x), pn(x))
fl = lambda n: cn(' '.join(reversed([a.strip() for a in n.split(',', 1)]))) if ',' in n else cn(n)
Phi = lambda z: .5 * (1 + math.erf(z / 2 ** .5)); inv = st.NormalDist().inv_cdf; K = dict(P=2.2, R=1.3, A=1.4, T=1.3); IX = dict(P=0, R=1, A=2, T=3); MINE = ('draftkings', 'fanduel', 'fanatics')
sd = lambda m, k: (k * max(m, .3) + (.15 * m) ** 2) ** .5; dec = lambda o: 1 + o / 100 if o > 0 else 1 + 100 / -o; nv = lambda o, u: (1 / o) / (1 / o + 1 / u)
def pover(m, L, k): s = sd(m, k); return (1 - Phi((L + .5 - m) / s), Phi((L - .5 - m) / s)) if L == int(L) else (1 - Phi((L - m) / s), Phi((L - m) / s))
def fair(LN, L, k, i, full=1.0):   # no-vig chance of the Over at line L at look i, from every book: same line directly when 2+ books have it, else the books' main lines moved to L (slope x full)
    q = [nv(v[0][i], v[1][i]) for v in LN.get(L, {}).values() if v[0][i] and v[1][i]]
    if len(q) >= 2: return st.median(q), 0.
    best = {}
    for l, B in LN.items():
        for b, v in B.items():
            if v[0][i] and v[1][i]:
                p = nv(v[0][i], v[1][i])
                if b not in best or abs(p - .5) < abs(best[b][1] - .5): best[b] = (l, p)
    if len(best) < 2: return None, None
    return min(.97, max(.03, st.median([p + full * .4 * (l - L) / sd(max(L, .5), k) for l, p in best.values()]))), st.median([l for l, _ in best.values()]) - L
names = json.load(open(f'{D}/catalog.json'))['names']; fps = {os.path.basename(f)[:10]: {cn(p[0]): p for p in json.load(open(f))['p']} for f in glob.glob(f'{D}/fp/*.json')}; days = sorted(fps)
TM = eval((lambda s: s[s.index('TM = ') + 5: s.index('\n', s.index('TM = '))])(open(f'{HERE}/inj_props_events.py').read()))
G = {}
for f in sorted(glob.glob(f'{D}/2*.json.gz')):
    d = os.path.basename(f)[:10]
    if not os.path.exists(f'{D}/box/{d}.json'): continue
    g = json.load(gzip.open(f)); by = collections.defaultdict(dict)
    for k, v in g['rows'].items():
        pid, s, L, b = k.split('|'); n = names.get(pid)
        if n: by[(fl(n), s)].setdefault(float(L), {})[b] = v
    G[f] = (d, g, by)
def close(LN, L, k, full=1.0):
    for i in range(13, 9, -1):   # last look with prices, at most 1 h before tip
        p, mv = fair(LN, L, k, i, full)
        if p is not None: return p, mv
    return None, None
def ci(v, g):
    c = collections.defaultdict(list); [c[a].append(x) for a, x in zip(g, v)]; ks = list(c); random.seed(1); o = sorted((lambda z: sum(z) / len(z))([x for k in random.choices(ks, k=len(ks)) for x in c[k]]) for _ in range(1000)); return o[50], o[949]
def line(lab, R):
    c = [r for r in R if r['cv'] is not None]
    if len(R) < 8 or len(c) < 5: print(f'  {lab:34s} n={len(R)}'); return None
    a, z = ci([r['cv'] for r in c], [r['g'] for r in c]); u = [r['w'] for r in R]; ua, uz = ci(u, [r['g'] for r in R]); cv = sum(r['cv'] for r in c) / len(c)
    print(f"  {lab:34s} n={len(R):4d} {sum(x > 0 for x in u)}-{sum(x < 0 for x in u)} result {100*sum(u)/len(u):+.1f}% [{100*ua:+.0f},{100*uz:+.0f}] | value at close {100*cv:+.1f}% [{100*a:+.1f},{100*z:+.1f}]"); return cv, sum(u) / len(u)
def feats(r):
    return {'Under': r['j'] == 1, 'points': r['s'] == 'P', 'line 10+': r['L'] >= 10, 'plus price': r['pr'] >= 2, 'gap 35%+': r['gap'] >= .35, 'gap 50%+': r['gap'] >= .5, '30+ minutes': r['min'] >= 30, 'under 26 minutes': r['min'] < 26, 'price better than fair': (r['ev'] or -1) > 0,
            'one book off by 3%+': r['off'] >= .03, 'early look (6+ h)': r['h'] >= 6, 'late look (under 2 h)': r['h'] < 2, 'line already moved our way': r['mvb'] > 0, 'home': r['home'], 'projection jumped 20%+': r['jump']}
def jump(p, d, s, mu, j):
    q = [fps[x][p][2 + IX[s]] for x in days if x < d and p in fps[x] and fps[x][p][6]][-5:]
    return len(q) >= 3 and ((mu / max(.5, st.mean(q)) - 1) * (1 if j == 0 else -1)) >= .2
# ---------- A: his placed props ----------
led = json.load(open(f'{REPO}/fp_ledger.json'))['picks']; P = [p for p in led if p.get('sport') == 'NBA' and p.get('user_placed') and p['status'] in ('WIN', 'LOSS')]
SK = dict(points='P', rebounds='R', assists='A', three_points_made='T'); X = []; miss = 0
idx = {(d, k): (f, by[k]) for f, (d, g, by) in G.items() for k in by}
for p in P:
    d = (dt.datetime.fromisoformat(p['commence_time'].replace('Z', '+00:00')) - dt.timedelta(hours=5)).date().isoformat(); s = SK.get(p['stat']); q = idx.get((d, (cn(p['player']), s)))
    pr = dec(p['mine']['price']); j = 0 if p['side'] == 'Over' else 1; r = dict(p=p, g=p['event_id'], j=j, s=s, L=float(p['line']), pr=pr, gap=p.get('gap') or 0, min=p.get('minutes') or 0, ev=(p['p_market'] * pr - 1) if p.get('p_market') else None, w=p['pnl'], cv=None, cv6=None, off=0, mvb=0, home=False, h=(dt.datetime.fromisoformat(p['commence_time'].replace('Z', '+00:00')) - dt.datetime.fromisoformat((p.get('user_placed_at') or p['logged_at']).replace('Z', '+00:00'))).total_seconds() / 3600, d=d)
    if q:
        for nm, fu in (('cv', 1.), ('cv6', .6)):
            po, mv = close(q[1], r['L'], K[s], fu); r[nm] = None if po is None else (po if j == 0 else 1 - po) * pr - 1; r['mv'] = None if mv is None else mv * (1 if j == 0 else -1)
        g = G[q[0]][1]; r['home'] = bool(TM.get(p['team']) and g['home'].endswith(TM[p['team']]))
    else: miss += 1
    r['jump'] = jump(cn(p['player']), d, s, p.get('proj') or p['line'], j); X.append(r)
if __name__ == '__main__':
    print('A. PLACED NBA PROPS', len(X), 'no price history', miss, '| closing price found', sum(r['cv'] is not None for r in X)); line('all placed', X)
    for r in X: r['cvx'], r['cv'] = r['cv'], r['cv6']
    line('  same, moves at 60% strength', X)
    for r in X: r['cv'] = r['cvx']
    M = [r for r in X if r.get('mv') is not None]; line('line moved our way by tip', [r for r in M if r['mv'] > 0]); line('line did not move', [r for r in M if r['mv'] == 0]); line('line moved against us', [r for r in M if r['mv'] < 0])
    own = lambda r: r['p'].get('close_p_market') is not None; line('our own close check existed', [r for r in X if own(r)]); line('our own close check was missing', [r for r in X if not own(r)])
    print('B. WHAT SETS HIS BETS APART (placed)')
    for k in feats(X[0]): line(k, [r for r in X if feats(r)[k]]); line('   not', [r for r in X if not feats(r)[k]])
    # ---------- C: never-bet props under the app's rule ----------
    H = [12, 10, 8, 6, 5, 4, 3, 2, 1.5, 1, .75, .5, .25, .03]; Q = []; LATER = []   # LATER = looks under 2 h of props that already passed earlier (for LATE1)
    for f, (d, g, by) in G.items():
        if d not in fps: continue
        per = 'A' if d < '2026-08' else 'B' if d <= '2026-12-12' else 'C'; bx = {cn(b[2]): b for b in json.load(open(f'{D}/box/{d}.json'))}; nb = 2 if per == 'A' else 4
        for (p, s), LN in by.items():
            q, r = bx.get(p), fps[d].get(p)
            if not q or not q[7] or not r or r[6] < 20: continue
            got = set()
            for i, h in enumerate(H[:-1]):
                o = {L: {b: (v[0][i], v[1][i]) for b, v in B.items() if v[0][i] and v[1][i] and b != 'pinnacle'} for L, B in LN.items()}; o = {L: c for L, c in o.items() if c}
                if not o: continue
                L = max(o, key=lambda l: (len(o[l]), -abs(.5 - st.median([nv(*v) for v in o[l].values()])))); c = o[L]
                if L < 3 or len(c) < nb: continue
                mu = r[2 + IX[s]]; j = 0 if mu >= L else 1
                if j in got and h >= 2: continue
                my = [(c[b][j], b) for b in MINE if b in c]
                if not my: continue
                pr, b = max(my); fo = st.median([nv(*v) for v in c.values()]); fj = fo if j == 0 else 1 - fo; ev = fj * pr - 1; gap = abs(mu - L) / max(L, .5)
                if pover(mu, L, K[s])[j] * pr - 1 < .35 or gap < .2 or ev < -.03 or not 1.4 <= pr <= 3.5: continue
                new = j not in got; got.add(j); x = q[3 + IX[s]]; po, mv = close(LN, L, K[s]); oth = [nv(*v) if j == 0 else 1 - nv(*v) for b2, v in c.items() if b2 != b]
                p0, m0 = next(((a, m) for i2 in range(0, i) for a, m in [fair(LN, L, K[s], i2)] if a is not None), (None, 0)); tm = TM.get(r[1])
                (Q if new else LATER).append(dict(per=per, d=d, p=p, tm=tm, tip=g['tip'], first=new, mvs=None if p0 is None else (fo - p0) * (1 if j == 0 else -1), g=g['id'], s=s, j=j, L=L, pr=pr, gap=gap, min=r[6], ev=ev, h=h, w=0 if x == L else (pr - 1 if (x > L) == (j == 0) else -1), cv=None if po is None else (po if j == 0 else 1 - po) * pr - 1, off=(st.median(oth) * pr - 1) if oth else 0,
                              mvb=0 if p0 is None else ((fo - p0) * (1 if j == 0 else -1) > .02), home=bool(tm and g['home'].endswith(tm)), jump=jump(p, d, s, mu, j)))
    print("C. NEVER-BET PROPS UNDER THE APP'S RULE (first look that qualifies)"); PER = dict(A='Jan-Apr', B='Oct 20-Dec 12', C='Dec 13 on (his period)')
    for a, n in PER.items(): line(n, [r for r in Q if r['per'] == a])
    for k in feats(Q[0]):
        print(k); v = {}
        for a in 'AB': v[a] = (line(f'   {PER[a]}', [r for r in Q if r['per'] == a and feats(r)[k]]), line('      without', [r for r in Q if r['per'] == a and not feats(r)[k]]))
        ok = all(v[a][0] and v[a][0][0] > 0 and v[a][0][1] > 0 and v[a][1] and v[a][0][0] > v[a][1][0] for a in 'AB'); print('   ==>', 'HOLDS' if ok else 'does not hold')
    ALL = Q + LATER
    print('D1. JUMP BY TIME OF THE LOOK (every look on its own, one per game, player, stat)')
    for a in 'AB':
        for lo, hi, n in ((6, 99, '6+ h'), (2, 6, '2-6 h'), (0, 2, 'under 2 h')):
            for v in (True, False): line(f"{PER[a]} {n} {'JUMP' if v else 'no jump'}", [r for r in Q if r['per'] == a and lo <= r['h'] < hi and r['jump'] == v])
    print('D2. HIS PERIOD, replay')
    for v in (True, False): line('JUMP' if v else 'no jump', [r for r in Q if r['per'] == 'C' and r['jump'] == v]); line('   under 2 h', [r for r in Q if r['per'] == 'C' and r['jump'] == v and r['h'] < 2])
    print('D3. LIVE LEDGER (projection and price as they stood)'); Y = []
    for p in led:
        if p.get('sport') != 'NBA' or p['status'] not in ('WIN', 'LOSS') or not p.get('proj') or not (p.get('mine') or p.get('best')): continue
        d = (dt.datetime.fromisoformat(p['commence_time'].replace('Z', '+00:00')) - dt.timedelta(hours=5)).date().isoformat(); s = SK.get(p['stat']); j = 0 if p['side'] == 'Over' else 1; q = idx.get((d, (cn(p['player']), s))); pr = dec((p.get('mine') or p['best'])['price']); cv = None
        if q: po, mv = close(q[1], float(p['line']), K[s]); cv = None if po is None else (po if j == 0 else 1 - po) * pr - 1
        Y.append(dict(g=p['event_id'], w=p['pnl'], cv=cv, jump=jump(cn(p['player']), d, s, p['proj'], j), pl=bool(p.get('user_placed')), rule=p['line'] >= 3 and (p.get('mine') or {}).get('edge', 0) >= .35, j=j))
    for v in (True, False):
        n = 'JUMP' if v else 'no jump'; line(f'all picks, {n}', [r for r in Y if r['jump'] == v]); line(f'  lines 3+ and edge 35%+, {n}', [r for r in Y if r['jump'] == v and r['rule']]); line(f'  he placed, {n}', [r for r in Y if r['jump'] == v and r['pl']]); line(f'  he did not place, {n}', [r for r in Y if r['jump'] == v and not r['pl']])
    json.dump([{k: r.get(k) for k in ('per', 'h', 'jump', 'w', 'cv', 'j', 's', 'g', 'd', 'p', 'tm', 'tip', 'L', 'pr', 'first', 'mvs')} for r in ALL], open('/tmp/why.json', 'w'))
    print('D4. WINS AGAINST THE CLOSING CHANCE')
    def d4(lab, R):
        R = [r for r in R if r['cv'] is not None and r['w'] != 0]; x = [(r['w'] > 0) - (r['cv'] + 1) / r['pr'] - (.01 if r['j'] else -.01) for r in R]; a, z = ci(x, [r['g'] for r in R])
        print(f"  {lab:34s} n={len(R):4d} won {100*sum(r['w'] > 0 for r in R)/len(R):.1f}% closing chance {100*sum((r['cv']+1)/r['pr'] for r in R)/len(R):.1f}% | extra after the Under effect {100*sum(x)/len(x):+.1f} pts [{100*a:+.1f},{100*z:+.1f}]")
    d4('all periods', Q); [d4('  ' + PER[a], [r for r in Q if r['per'] == a]) for a in 'ABC']; d4('looks under 2 h', [r for r in Q if r['h'] < 2]); d4('looks 6+ h', [r for r in Q if r['h'] >= 6])
    R = [dict(r, per=0) for r in X if r['cv'] is not None]; d4('HIS PLACED BETS', R)
    a = [r['w'] for r in Q]; l, h = ci(a, [r['g'] for r in Q]); print(f'  replay result, all {len(a)}: {100*sum(a)/len(a):+.1f}% [{100*l:+.1f},{100*h:+.1f}], record {sum(x>0 for x in a)}-{sum(x<0 for x in a)}')
