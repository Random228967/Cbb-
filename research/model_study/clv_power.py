# Dec 22 (D22a/D22c): true-close CLV with POWER no-vig for moneylines (C1 Dec 21: power fits college underdogs; proportional flatters them ~2 pts).
# Spreads/totals unchanged (clv_recheck zero-band translation). Read-only. Usage: python3 research/model_study/clv_power.py  (needs /tmp/od)
import sys, os, json, numpy as np
sys.argv = [sys.argv[0], '/tmp/od']; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import clv_recheck as C
from scipy.optimize import brentq
def pw(a, b): k = brentq(lambda k: a ** k + b ** k - 1, .3, 4); return a ** k
def clv(p):
    g, sw = C.find(p); f = C.fair_close(p, g, sw) if g else None
    if f is None: return None, None
    fp = f
    if p['mk'] == 'm' and g['close'].get('m'):
        m = g['close']['m']; h, a = (m[1], m[0]) if sw else (m[0], m[1]); q = (C.imp(h), C.imp(a)); mine, oth = (q if p['side'] == 'home' else q[::-1]); fp = pw(mine, oth)
    d = C.dec(C.gprice(p)); return f * d - 1, fp * d - 1
def show(lbl, P):
    v = [clv(p) for p in P]; v = [x for x in v if x[0] is not None]
    if not v: print(f'{lbl:34s} n=0'); return
    a = np.array(v); se = a[:, 1].std() / len(a) ** .5 if len(a) > 1 else float('nan')
    print(f'{lbl:34s} n={len(a):3d} CLV proportional {100*a[:,0].mean():+.1f}% | power-ML {100*a[:,1].mean():+.1f}% 90% [{100*(a[:,1].mean()-1.645*se):+.1f},{100*(a[:,1].mean()+1.645*se):+.1f}]')
if __name__ == '__main__':
    ev = json.load(open('ev_ledger.json'))['picks']; bc = json.load(open('bet_checks.json'))['checks']
    ck = lambda p: bc.get('ev|' + p['pick_id'].replace('ev_', '', 1), {})
    G = ('WIN', 'LOSS', 'PUSH')
    show('REAL bets (not missing)', [p for p in ev if p.get('bet') and p.get('status') in G and not ck(p).get('missing_at')])
    show('  REAL moneylines', [p for p in ev if p.get('bet') and p.get('mk') == 'm' and p.get('status') in G and not ck(p).get('missing_at')])
    show('AGREE verified alerts', [p for p in ev if p.get('agree_rule') and p.get('alerted_at') and p.get('status') in G])
    tb = json.load(open('ev_testbooks_ledger.json'))['picks']
    for b in ('bet_rivers_co', 'caesars'): show(f'testbook {b} verified', [p for p in tb if p.get('book') == b and p.get('verified') and p.get('status') in G])
