# F2 (Dec 26 2026, rules in EXPLORATION_LOG.md): live rule with and without the 20% gap filter, filled at the NEXT look. Usage: fill_test.py <papi_props dir>
import sys,io,contextlib,os,math
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__))); sys.argv=['x',sys.argv[1],'2026-10-20','2026-12-31','part']
src=open(os.path.join(os.path.dirname(os.path.abspath(__file__)),'filter_test.py')).read().split("print(len(S.games)")[0]
__file__=os.path.join(os.path.dirname(os.path.abspath(__file__)),'filter_test.py'); exec(src)
def fill(fs):
    o=[]
    for v in LK.values():
        for i,z in enumerate(v):
            if all(f(z) for f in fs):
                n=v[i+1] if i+1<len(v) else None
                if n and n['L']==z['L'] and n['ev']>=-.02 and 1.4<=n['pr']<=3.5: o.append(n); break
    return o
K=lambda z:(z['g'],z['p'],z['s'],z['side']); V0=fill(LIVE.values()); V1=fill([f for m,f in LIVE.items() if m!='gap']); k={K(z) for z in V0}; X=[z for z in V1 if K(z) not in k]
def ll(B,q): B=[b for b in B if b['w']]; return sum(-math.log(max(.01,q(b) if b['w']>0 else 1-q(b))) for b in B)/len(B)
for n,B in(('V0 live',V0),('V1 no gap filter',V1),('X added bets',X)):
    rep(n,B); rep('   to Nov 20',[b for b in B if b['d']<'2026-11-21']); rep('   Nov 21 on',[b for b in B if b['d']>='2026-11-21'])
    c=[(b['g'],b['cp']) for b in B if b['cp'] is not None]; a,z=S.ci(c); print(f"   power vs close 90% [{100*a:+.1f},{100*z:+.1f}]  log loss market {ll(B,lambda b:b['pm']):.4f} model {ll(B,lambda b:min(.99,(b['e']+1)/b['pr'])):.4f} 90/10 blend {ll(B,lambda b:.9*b['pm']+.1*min(.99,(b['e']+1)/b['pr'])):.4f}")
