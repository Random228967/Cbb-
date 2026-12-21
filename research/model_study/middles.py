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
lg = 'basketball_ncaab'; PAIRS = []; rows = []; games = set(); nos = 0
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
                        if G == 2: PAIRS.append((k, (lo['Over'][0] if k == 'totals' else -hb_[key][0]), (hi['Under'][0] if k == 'totals' else ab_[oth][0]), dec(r1[1]), dec(r2[1])))
                        rows.append((J['date'], k, G, gap, pn, r1[0] > 0 and r2[0] > 0))
print('games with both books', len(games), 'pairs', len(rows), 'no score', nos)
for k in ('spreads', 'totals'):
    for G in (2, 3):
        for n, fn in (('train', lambda d: d < '2026-11-01'), ('holdout', lambda d: d >= '2026-11-01')):
            r = [x for x in rows if x[1] == k and x[2] == G and fn(x[0])]
            if len(r) < 2: print(k, G, n, len(r)); continue
            v = np.array([x[4] for x in r]); print(f"{k:8s} gap>={G} {n:8s} n={len(r):4d} middle hit {np.mean([x[5] for x in r]):.3f} ROI on total stake {100*v.mean():+.2f}% ±{164.5*v.std(ddof=1)/len(v)**.5:.2f} share of pairs profitable {np.mean(v>0):.2f}")
# ---- kill-check: low-noise expected ROI. Middle chance = share of ALL games in this archive with a similar line (+-2.5 pts of the pair's
# midpoint) whose result fell strictly between the two lines, applied to each pair's real prices.
allg = []; seen = set()
for f in sorted(glob.glob(f'{ROOT}/oddsapi_hist/{lg}/*.json')):
    for s in json.load(open(f))['snaps'][-1:]:
        for g in s['data']:
            B = {b['key']: b for b in g['bookmakers']}; bk = B.get('draftkings') or B.get('fanduel')
            if not bk or g['id'] in seen: continue
            a, t = oc(bk, 'spreads'), oc(bk, 'totals'); sc = find_score(lg, g['commence_time'], g['home_team'], g['away_team'])
            if not sc: continue
            seen.add(g['id'])
            if a and g['home_team'] in a and a[g['home_team']][0] is not None: allg.append(('spreads', -a[g['home_team']][0], sc[0] - sc[1]))
            if t and 'Over' in t: allg.append(('totals', t['Over'][0], sc[0] + sc[1]))
exp = collections.defaultdict(list)
for (k, lo, hi, d1, d2) in PAIRS:
    mid = (lo + hi) / 2
    # spreads: a favourite by x is the mirror image of an underdog by x, so use both orientations
    r = [y - L for kk, L, y in allg if kk == k and abs(L - mid) <= 2.5] + ([-(y - L) for kk, L, y in allg if kk == 'spreads' and k == 'spreads' and abs(-L - mid) <= 2.5])
    n = len(r); w = hi - lo
    p = np.mean([(lo - mid) < z < (hi - mid) for z in r]) if n >= 60 else None
    if p is None: continue
    if lo < 0 < hi and k == 'spreads': p = np.mean([lo < y < hi and y != 0 for kk, L, y in allg if kk == k and abs(L) <= 2.5])
    exp[(k, 'crosses 0' if (k == 'spreads' and lo < 0 < hi) else 'normal')].append((p, (p * (d1 + d2) + (1 - p) * (d1 + d2) / 2 - 2) / 2, w))
print('\nKILL-CHECK (expected, all pairs):')
for k, v in exp.items(): v = np.array(v); print(f"  {k} pairs {len(v)} mean gap {v[:,2].mean():.1f} middle chance {v[:,0].mean():.3f} expected ROI on total stake {100*v[:,1].mean():+.2f}% (pairs with expected ROI >= +1.5%: {np.mean(v[:,1]>=.015):.0%})")
