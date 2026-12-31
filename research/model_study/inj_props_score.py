# IR1 step 2 (rule in EXPLORATION_LOG.md, Dec 31 2026): teammates' props around official "Out" reports. Usage: python3 research/model_study/inj_props_score.py [/tmp/od]
import sys, os, json, glob, gzip, re, unicodedata, collections, statistics as st, math, numpy as np, datetime as dt
ROOT = sys.argv[1] if len(sys.argv) > 1 else '/tmp/od'; P = f'{ROOT}/papi_props'; HERE = os.path.dirname(os.path.abspath(__file__))
def cn(x):
    x = unicodedata.normalize('NFD', x).encode('ascii', 'ignore').decode().lower(); x = re.sub(r"[.'’]", '', x); x = re.sub(r'\b(jr|sr|ii|iii|iv)\b', '', x); return re.sub(r'[^a-z]+', ' ', x).strip()
fl = lambda x: cn(' '.join(reversed(x.split(', ', 1)))) if ', ' in x else cn(x)
src = open(f'{HERE}/inj_props_events.py').read(); TM = eval(src[src.index('TM = ') + 5: src.index('\n', src.index('TM = '))])
Phi = lambda z: .5 * (1 + math.erf(z / 2 ** .5)); inv = st.NormalDist().inv_cdf
VK = dict(P=2.2, R=1.3, A=1.4, T=1.3); sd = lambda m, k: (k * max(m, .3) + (.15 * m) ** 2) ** .5
def mu(L, po, k):
    m, z = L, inv(min(.97, max(.03, po)))
    for _ in range(4): m = L + z * sd(m, k)
    return m
names = json.load(open(f'{P}/catalog.json'))['names']; MINE = ('draftkings', 'fanduel', 'fanatics'); EV = json.load(open(f'{HERE}/../../auto/inj_props_events.json'))
fp = {os.path.basename(f)[:10]: {cn(p[0]): (TM.get(p[1]), p[6]) for p in json.load(open(f))['p']} for f in glob.glob(f'{P}/fp/*.json')}; box = {}
for f in glob.glob(f'{P}/box/*.json'): box[os.path.basename(f)[:10]] = {cn(b[2]): b for b in json.load(open(f))}
po = lambda q: (1 / q[1]) / (1 / q[1] + 1 / q[2])
def cons(B, k, skip=None):
    v = [mu(q[0], po(q), k) for b, q in B.items() if b != skip]; return st.median(v) if len(v) >= 2 else None
grp = collections.defaultdict(list); [grp[(e['fx'], e['team'], e['t'])].append(e) for e in EV]
outs = collections.defaultdict(set); [outs[(e['fx'], e['team'])].add(cn(e['player'])) for e in EV]
F = {os.path.basename(f).split('_', 1)[1][:-8]: f for f in glob.glob(f'{P}/injmove/*.gz')}; R, seen = [], set()
for (fx, tm, t), es in sorted(grp.items()):
    if fx not in F: continue
    j = json.load(gzip.open(F[fx])); d = os.path.basename(F[fx])[:10]; S = j['at'][t]; O = j['off']; i0 = O.index(0)
    main = any(e['was'] != 'Doubtful' for e in es); H = [fp[x] for x in sorted(fp) if x <= d][-6:]
    for ps, cl in j['close'].items():
        pid, s = ps.split('|'); n = fl(names.get(pid) or ''); q = [h[n] for h in H if n in h and h[n][1]]
        if not n or not q or q[-1][0] != tm or max(x[1] for x in q[-5:]) < 18 or n in outs[(fx, tm)]: continue
        seen.add(n); k = VK[s]; tot = cons({b: v[:3] for b, v in cl.items()}, k); m0 = [cons(x.get(ps, {}), k) if x else None for x in S]
        r = dict(ev=(fx, tm, t), d=d, s=s, main=main, off={}, cl=tot, m=dict(zip(O, m0)), bk={}, book={})
        for o, x in zip(O, S):
            if not x: continue
            B = x.get(ps, {}); r['bk'][o] = {b: mu(B[b][0], po(B[b]), k) for b in MINE if b in B}
            best = None
            for b in MINE:
                if b not in B: continue
                f = cons({c: v[:3] for c, v in cl.items()}, k, b)
                if f is None: continue
                p = 1 - Phi((B[b][0] - f) / sd(f, k))   # books' main lines are x.5
                # choose the book with what he could see THEN: best chance against the other books at that moment, else the lowest line
                now = cons(B, k, b); vis = (1 - Phi((B[b][0] - (now if now is not None else B[b][0])) / sd(B[b][0], k))) * B[b][1]
                if best is None or vis > best[0]: best = (vis, p * B[b][1] - 1, B[b][0], B[b][1], b)
            if best: r['off'][o] = best[1:]
        b = box.get(d, {}).get(n); r['res'] = b[{'P': 4, 'R': 5, 'A': 6, 'T': 7}[s]] if b and len(b) > 7 else None
        R.append(r)
print('games', len(F), 'events used', len({r['ev'] for r in R}), 'props', len(R), 'sample box row', next(iter(next(iter(box.values())).values())))
def show(lab, rows, o):
    G = collections.defaultdict(list); [G[r['ev']].append(r['off'][o][0]) for r in rows if o in r['off']]
    a = np.array([np.mean(v) for v in G.values()]); n = sum(map(len, G.values()))
    if len(a) < 5: print(f'  {lab:34s} n={n}'); return
    se = a.std(ddof=1) / len(a) ** .5; print(f'  {lab:34s} props={n:4d} events={len(a):3d} value {100*a.mean():+.1f}% [{100*(a.mean()-1.645*se):+.1f},{100*(a.mean()+1.645*se):+.1f}]')
M = [r for r in R if r['main'] and r['s'] == 'P']; A = [r for r in M if r['d'] < '2026-12-01']; B = [r for r in M if r['d'] >= '2026-12-01']
print('MAIN (points Over, 2 min after)'); show('Mar-Apr, Oct-Nov', A, 2); show('Dec', B, 2)
print('By time, all months'); [show(f'{o:+d} min', M, o) for o in (-120, -60, -30, -15, -5, 0, 1, 2, 3, 5, 10, 30)]
print('Share of the move (2 h before the report -> tip) already in the price; only props that moved 0.5+ points up')
U = [r for r in M if r['cl'] is not None and r['m'].get(-120) is not None and r['cl'] - r['m'][-120] >= .5]
for o in (-60, -30, -15, -5, -1, 0, 1, 2, 3, 5, 10, 15, 30, 60):
    v = [min(1.5, max(-.5, (r['m'][o] - r['m'][-120]) / (r['cl'] - r['m'][-120]))) for r in U if r['m'].get(o) is not None]
    if v: print(f'  {o:+4d} min: {100*np.mean(v):.0f}% of the move (n={len(v)}); props still listed at DraftKings {100*np.mean(["draftkings" in r["bk"].get(o, {}) for r in U]):.0f}%, FanDuel {100*np.mean(["fanduel" in r["bk"].get(o, {}) for r in U]):.0f}%')
print('average move 2 h before -> tip, all main props', round(np.mean([r['cl'] - r['m'][-120] for r in M if r['cl'] is not None and r['m'].get(-120) is not None]), 2))
print('Description, 2 min after'); [show(s, [r for r in R if r['main'] and r['s'] == s], 2) for s in 'RAT']; show('points, was Doubtful', [r for r in R if not r['main'] and r['s'] == 'P'], 2)
json.dump([dict(ev=str(r['ev']), d=r['d'], s=r['s'], main=r['main'], off=r['off'], res=r['res']) for r in R], open('/tmp/ir1.json', 'w'))
