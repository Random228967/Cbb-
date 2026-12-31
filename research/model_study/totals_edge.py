# TE1 (Dec 31 2026; rule in EXPLORATION_LOG.md): do men's college totals need a 4% edge? Usage: python3 research/model_study/totals_edge.py [/tmp/od]
import sys, os, json, glob, collections, random, statistics as st, datetime as dt, re
ROOT = sys.argv[1] if len(sys.argv) > 1 else '/tmp/od'; SL = .026; MINE = ('draftkings', 'fanduel', 'fanatics'); SKIP = ('pinnacle', 'betonlineag', 'lowvig')
imp = lambda o: -o / (-o + 100) if o < 0 else 100 / (o + 100); dec = lambda o: 1 + o / 100 if o > 0 else 1 + 100 / -o; T = lambda s: dt.datetime.fromisoformat(s.replace('Z', '+00:00')).timestamp()
src = open(os.path.dirname(os.path.abspath(__file__)) + '/hb.py').read(); ns = {}
try: exec(compile(src[:src.index('def outcomes(')].replace("'/tmp/od'", repr(ROOT)), 'hb', 'exec'), ns); score = ns['find_score']
except Exception as e: print('no scores:', str(e)[:100]); score = None
def quotes(g):
    q = {}
    for b in g['bookmakers']:
        for m in b['markets']:
            if m['key'] != 'totals': continue
            o = {x['name']: x for x in m['outcomes']}
            if 'Over' in o and 'Under' in o and o['Over'].get('point') == o['Under'].get('point') and all(100 <= abs(o[k]['price']) <= 5000 for k in ('Over', 'Under')): q[b['key']] = (float(o['Over']['point']), o['Over']['price'], o['Under']['price'])
    return q
def over(e, L, mx): d = L - e[0]; p = imp(e[1]) / (imp(e[1]) + imp(e[2])); return None if abs(d) > mx + 1e-9 else p - SL * d
def load(files, cmin=.01):
    R = []
    for f in files:
        rec = json.load(open(f)); G = collections.defaultdict(list)
        for s in sorted(rec['snaps'], key=lambda s: s['at'] or ''):
            for g in s['data'] or []:
                q = quotes(g)
                if q and T(s['at']) < T(g['commence_time']): G[g['id']].append((T(s['at']), q, g))
        for i, S in G.items():
            tip = T(S[0][2]['commence_time']); P = [x for x in S if 'pinnacle' in x[1]]
            if len(P) < 2: continue
            pc = P[-1]; seen = set()
            for t, q, g in S:
                if 'pinnacle' not in q or tip - t < 600 or t >= pc[0]: continue
                for j in (0, 1):
                    if j in seen: continue
                    best = None
                    for b in MINE:
                        if b not in q: continue
                        L, o = q[b][0], q[b][1 + j]; p = over(q['pinnacle'], L, 2)
                        if p is None: continue
                        ev = (p if j == 0 else 1 - p) * dec(o) - 1; oth = [over(e, L, 3) for k, e in q.items() if k != b and k not in SKIP]; oth = [x for x in oth if x is not None]
                        if len(oth) < 3: continue
                        m = st.median(oth); ce = (m if j == 0 else 1 - m) * dec(o) - 1
                        if ev >= .025 and ce >= cmin and (best is None or ev > best[0]): best = (ev, b, L, o)
                    if not best: continue
                    seen.add(j); ev, b, L, o = best; c = over(pc[1]['pinnacle'], L, 12); w = None
                    if score:
                        try:
                            z = score('basketball_ncaab', g['commence_time'], g['home_team'], g['away_team'])
                            if z: s_ = z[0] + z[1]; w = 0 if s_ == L else (dec(o) - 1 if (s_ > L) == (j == 0) else -1)
                        except Exception: pass
                    R.append(dict(g=i, ev=ev, b=b, cv=(c if j == 0 else 1 - c) * dec(o) - 1, w=w, h=(tip - t) / 3600, gap=(tip - pc[0]) / 3600))
    return R
def line(lab, R):
    if len(R) < 5: print(f'  {lab:24s} n={len(R)}'); return
    c = collections.defaultdict(list); [c[r['g']].append(r['cv']) for r in R]; ks = list(c); random.seed(1); o = sorted((lambda z: sum(z) / len(z))([x for k in random.choices(ks, k=len(ks)) for x in c[k]]) for _ in range(2000)); W = [r['w'] for r in R if r['w'] is not None]
    print(f"  {lab:24s} n={len(R):4d} value at close {100*sum(r['cv'] for r in R)/len(R):+.1f}% [{100*o[100]:+.1f},{100*o[1899]:+.1f}] beat it {100*sum(r['cv'] > 0 for r in R)/len(R):.0f}% | {sum(x > 0 for x in W)}-{sum(x < 0 for x in W)} {100*sum(W)/max(1,len(W)):+.1f}%")
def show(nm, R):
    print(nm, 'bets', len(R), '| last look a median', round(st.median(r['gap'] for r in R), 1) if R else '', 'h before tip'); line('all 2.5%+', R); line('2.5-4%', [r for r in R if r['ev'] < .04]); line('4%+', [r for r in R if r['ev'] >= .04]); line('  4-6%', [r for r in R if .04 <= r['ev'] < .06]); line('  6%+', [r for r in R if r['ev'] >= .06])
    for b in MINE: line(f'  {b} 2.5-4%', [r for r in R if r['b'] == b and r['ev'] < .04]); line(f'  {b} 4%+', [r for r in R if r['b'] == b and r['ev'] >= .04])
if __name__ == '__main__':
    show('FRESH DAYS', load(sorted(glob.glob(f'{ROOT}/oddsapi_tot/basketball_ncaab/*.json')))); show('OLDER PULLS', load(sorted(glob.glob(f'{ROOT}/oddsapi_hist/basketball_ncaab/*.json')) + sorted(glob.glob(f'{ROOT}/oddsapi_h5m/basketball_ncaab/*.json'))))
    print('DESCRIPTION: Pinnacle edge only, other books not asked'); show('FRESH + OLDER', load(sorted(glob.glob(f'{ROOT}/oddsapi_tot/basketball_ncaab/*.json')) + sorted(glob.glob(f'{ROOT}/oddsapi_hist/basketball_ncaab/*.json')) + sorted(glob.glob(f'{ROOT}/oddsapi_h5m/basketball_ncaab/*.json')), -9))
