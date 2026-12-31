# Real-money P/L from real_bets.json (book exports, dollars). Bonus-stake effects flagged. Bootstrap by DATE+matchup. Usage: python3 research/model_study/real_money.py
import json, random, collections, re
random.seed(5); B = json.load(open('real_bets.json'))['bets']
dec = lambda o: 1 + o / 100 if o > 0 else 1 + 100 / -o
canceled = lambda b: bool(re.search(r'cash(ed)?[\s-]*out', f"{b.get('detail')} {b.get('selection')}", re.I)) and (b.get('wager') or 0) > 0 and abs(b.get('net') or 0) <= .05 * b['wager'] + 1e-9   # his rule, Dec 31: cashed out for about the stake = canceled, never counted (same as nuCanceled in index.html)
S = [b for b in B if b.get('net') is not None and b['result'] in ('W', 'L') and not canceled(b)]
print('results', collections.Counter(b['result'] for b in B), 'dates', min(b['date'] for b in B), max(b['date'] for b in B))
def be(b): return 1 / dec(b['odds']) if b.get('odds') else None
def line(lbl, X, mn=1):
    if len(X) < mn: return
    w = sum(b['result'] == 'W' for b in X); st = sum(b['wager'] or 0 for b in X); net = sum(b['net'] for b in X)
    g = collections.defaultdict(lambda: [0, 0])
    for b in X: k = (b['date'], b['matchup']); g[k][0] += b['net']; g[k][1] += b['wager'] or 0
    G = list(g.values()); o = []
    for _ in range(3000):
        x = random.choices(G, k=len(G)); s = sum(a[1] for a in x); o.append(sum(a[0] for a in x) / s if s else 0)
    o.sort(); p = [be(b) for b in X if be(b)]
    print(f"{lbl[:34]:34} n={len(X):3} {w}-{len(X)-w} ({100*w/len(X):.0f}%, needs {100*sum(p)/max(1,len(p)):.0f}%) staked ${st:7.0f} net ${net:+8.2f} ROI {100*net/max(st,1):+6.1f}% [{100*o[150]:+.0f},{100*o[2850]:+.0f}]" + ('' if len(X) >= 30 else '  small'))
if __name__ == '__main__':
    line('ALL', S)
    for key in ('book', 'sport', 'type', 'boost'):
        print('--', key)
        for k, v in collections.Counter(str(b.get(key)) for b in S).most_common(14): line(f'{k}', [b for b in S if str(b.get(key)) == k])
    print('-- sport x type')
    for k, v in collections.Counter((b['sport'], b['type']) for b in S).most_common(16): line(' / '.join(k), [b for b in S if (b['sport'], b['type']) == k], 4)
