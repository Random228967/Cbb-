# J3 (Dec 21 2026): bet BOTH sides when DraftKings and FanDuel hang NCAAB lines >= G points apart (Odds API historical snapshots).
# Usage: python3 research/model_study/middles.py   (needs /tmp/od). One pair per game x market = first snapshot that qualifies.
import json, glob, io, contextlib, os, sys, math, collections
import numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
src = open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'hb.py')).read().split('def outcomes(')[0]
exec(src)   # scores + find_score from hb.py
def oc(bk, k):
    for m in bk['markets']:
        if m['key'] == k: return {o['name']: (o.get('point'), o['price']) for o in m['outcomes']}
lg = 'basketball_ncaab'; gaps = collections.Counter(); rows = []; games = set(); nos = 0
for f in sorted(glob.glob(f'{ROOT}/oddsapi_hist/{lg}/*.json')):
    J = json.load(open(f)); done = set()
    for s in J['snaps']:
        for g in s['data']:
            if pd.Timestamp(g['commence_time']) <= pd.Timestamp(s['at']): continue
            B = {b['key']: b for b in g['bookmakers']}
            if 'draftkings' not in B or 'fanduel' not in B: continue
            games.add(g['id'])
            for k in ('spreads', 'totals'):
                a, b = oc(B['draftkings'], k), oc(B['fanduel'], k)
                if not a or not b: continue
                key = 'Over' if k == 'totals' else g['home_team']; oth = 'Under' if k == 'totals' else g['away_team']
                if key not in a or key not in b or oth not in a or oth not in b: continue
                la, lb = a[key][0], b[key][0]
                if la is None or lb is None: continue
                gap = abs(la - lb)
                if gap < 2 or gap > 8: continue
                for G in (2, 3):
                    if gap >= G and (g['id'], k, G) not in done:
                        done.add((g['id'], k, G))
                        sc = find_score(lg, g['commence_time'], g['home_team'], g['away_team'])
                        if not sc: nos += 1; continue
                        hs, as_ = sc[0], sc[1]
                        if k == 'totals':
                            lo, hi = (a, b) if la < lb else (b, a); x = hs + as_
                            r1 = (x - lo['Over'][0], lo['Over'][1]); r2 = (hi['Under'][0] - x, hi['Under'][1])
                        else:   # home at the higher home line, away at the other book
                            hb_, ab_ = (a, b) if la > lb else (b, a); m = hs - as_
                            r1 = (m + hb_[key][0], hb_[key][1]); r2 = (-m + ab_[oth][0], ab_[oth][1])
                        pn = sum((dec(p) - 1) if v > 0 else -1 if v < 0 else 0 for v, p in (r1, r2)) / 2
                        rows.append((J['date'], k, G, gap, pn, r1[0] > 0 and r2[0] > 0))
print('games with both books', len(games), 'pairs', len(rows), 'no score', nos)
for k in ('spreads', 'totals'):
    for G in (2, 3):
        for n, fn in (('train', lambda d: d < '2026-11-01'), ('holdout', lambda d: d >= '2026-11-01')):
            r = [x for x in rows if x[1] == k and x[2] == G and fn(x[0])]
            if len(r) < 2: print(k, G, n, len(r)); continue
            v = np.array([x[4] for x in r]); print(f"{k:8s} gap>={G} {n:8s} n={len(r):4d} middle hit {np.mean([x[5] for x in r]):.3f} ROI on total stake {100*v.mean():+.2f}% ±{164.5*v.std(ddof=1)/len(v)**.5:.2f} share of pairs profitable {np.mean(v>0):.2f}")
# ---- kill-check: low-noise expected ROI. Middle probability from ALL SBR games with a similar closing line (not from the pairs' own results).
print('\nKILL-CHECK: expected ROI with the middle chance taken from all historical games at a similar line')
hist = []
for h, a, x, y, bk in sdf[lg][['home', 'away', 'hs', 'as', 'bk']].itertuples(index=False):
    hist.append((x - y, x + y, bk))
print('sample books field:', str(hist[-1][2])[:300], len(hist))
