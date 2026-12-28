# BP1 (Dec 28 2026): are the boosted parlays worth the risk? Rule in EXPLORATION_LOG "BP1". Run t_boost.py first (writes /tmp/model/boost.pkl). Prints no picks.
import json, re, numpy as np, pandas as pd
R = json.load(open('real_bets.json'))['bets']; L = json.load(open('boost_ledger.json'))['picks']
dec = lambda o: 1 + o / 100 if o > 0 else 1 + 100 / -o
isP = lambda b: bool(re.search('parlay|sgp', b['type'], re.I)) or (b['type'] == 'Odds boost' and b['selection'].count(',') >= 1)
B = [b for b in R if b.get('boost') and b['result'] in 'WL' and 'PROVISIONAL' not in json.dumps(b)]
def show(name, v):
    if not v: return print(name, 'n=0')
    w = sum(b['result'] == 'W' for b in v); st = sum(b['wager'] for b in v); net = sum(b['net'] for b in v); f = [b['net'] / b['wager'] for b in v]; m = sorted([b['net'] for b in v])[-2:]
    print(f"{name:34s} n={len(v):3d} {w}-{len(v)-w} win {w/len(v):.0%} avg payout {np.mean([dec(b['odds'])-1 for b in v]):.2f} staked ${st:.0f} net ${net:+.2f} ROI {net/st:+.0%} | flat 1u {sum(f):+.1f}u | without best two ${net-sum(m):+.0f} | stakes>$30: {sum(b['wager']>30 for b in v)}")
P = [b for b in B if isP(b)]; tok = [b for b in B if 'Early Win' in b['boost']]; S = [b for b in B if not isP(b) and b not in tok]
show('boosted parlays', P); show('boosted straight', S); show('Early Win tokens', tok)
for d in ('2026-12-20',): show('  parlays from Dec 20', [b for b in P if b['date'] >= d]); show('  straight from Dec 20', [b for b in S if b['date'] >= d])
for k in ('Draft', 'FanD', 'Fana'): show('  parlays ' + k, [b for b in P if b['book'].startswith(k)])
base = lambda b: (lambda m: float(m.group(1)) if m else None)(re.search(r'from ([+-]?\d+)', b['boost'], re.I))
def bst(b):
    o = base(b); return None if o is None else (dec(b['odds']) - 1) / (dec(o) - 1) - 1
print('boost sizes, parlays', sorted(round(x, 2) for x in map(bst, P) if x is not None)); print('boost sizes, straight', sorted(round(x, 2) for x in map(bst, S) if x is not None))
flat = [b['net'] / b['wager'] / 1 for b in P]; rng = np.random.default_rng(1)
for n, v in (('parlay', P), ('straight', S)):
    f = np.array([b['net'] / b['wager'] for b in v]); bs = rng.choice(f, (20000, len(f))).mean(1); print(n, 'flat ROI 90% range', np.percentile(bs, [5, 95]).round(2))
    q = [(1 / dec(base(b)), b) for b in v if base(b) is not None]; print('   wins', sum(b['result'] == 'W' for _, b in q), 'book-implied wins (upper bound, vig in)', round(sum(p for p, _ in q), 1), 'n', len(q))
print('\nBOOK CUT where legs were saved')
for p in L:
    if len(p['legs']) < 2 or not (p.get('result') and isinstance(p['result'], dict)): continue
    o = p['result']['odds']; m = [b for b in P if b['odds'] == o and b['wager'] == p['result']['stake'] and b['date'] >= p['day']]
    if not m or base(m[0]) is None: continue
    prod = np.prod([dec(float(l['price'])) for l in p['legs']]); D = dec(base(m[0])); print(f"  {m[0]['book'][:8]} {m[0]['type']:8s} legs {len(p['legs'])} product {prod:.2f} base {D:.2f} cut {1-D/prod:+.1%}")
print('\nBREAK-EVEN profit boost: legs priced k% worse than fair each, book cut c on the parlay, base payout D')
for n, k, c in ((1, .025, 0), (2, .025, 0), (3, .025, 0), (3, .025, .05), (3, .025, .10), (3, .025, .15), (4, .025, .15)):
    for D in (1.6, 2.4, 4.0) if n > 1 else (1.6, 2.0, 3.0):
        p = (1 - k) ** n * (1 - c) / D; be = ((1 / p) - 1) / (D - 1) - 1; ev = lambda b: p * (1 + (1 + b) * (D - 1)) - 1
        print(f"  legs {n} cut {c:.0%} base payout {D:.1f}x win {p:.0%} break-even boost {be:.0%} | EV at 25% {ev(.25):+.1%} 30% {ev(.3):+.1%} 50% {ev(.5):+.1%}")
print('\nSAME TOKEN sim, $25 a boost, expected-value odds (win chance = average fair chance, payout = median)')
T = pd.read_pickle('/tmp/model/boost.pkl')
for b in (.3, .5):
    for n in (1, 2, 3):
        q = T[(T.n == n) & (T.boost == b)]; pay, ev = q.pay.median(), q.ev.mean(); p = (1 + ev) / (1 + pay)
        for N in (50, 100):
            w = rng.random((20000, N)) < p; t = 25 * np.where(w, pay, -1).sum(1); run = [max(map(len, ''.join('L' if not x else ' ' for x in r).split()), default=0) for r in w[:4000]]
            print(f"  boost {b:.0%} legs {n} N={N}: win {p:.0%} pays {pay:.2f} EV {ev:+.1%} avg ${t.mean():+.0f} 5-95% ${np.percentile(t,5):+.0f}..${np.percentile(t,95):+.0f} down {np.mean(t<0):.0%} longest losing run median {np.median(run):.0f} (1 in 10: {np.percentile(run,90):.0f})")
