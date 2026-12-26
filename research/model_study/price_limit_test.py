# F4 (Dec 26 2026, rules in EXPLORATION_LOG.md): NBA prop price limit at 2%, 3%, 4%. Usage: price_limit_test.py <papi_props dir>
import sys,os,math,json
HERE=os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0,HERE); sys.argv=['x',sys.argv[1],'2026-10-20','2026-12-31','part']
src=open(os.path.join(HERE,'filter_test.py')).read().split("print(len(S.games)")[0]; __file__=os.path.join(HERE,'filter_test.py'); exec(src)
OTH=[f for m,f in LIVE.items() if m!='price']; K=lambda z:(z['g'],z['p'],z['s'],z['side']); LIM=(.02,.03,.04)
def fill(c):
    o=[]
    for v in LK.values():
        for i,z in enumerate(v):
            if z['ev']>=-c and all(f(z) for f in OTH):
                n=v[i+1] if i+1<len(v) else None
                if n and n['L']==z['L'] and n['ev']>=-c and 1.4<=n['pr']<=3.5: o.append(n); break
    return o
def ll(B,q): B=[b for b in B if b['w']]; return sum(-math.log(max(.01,q(b) if b['w']>0 else 1-q(b))) for b in B)/max(1,len(B))
def full(n,B):
    rep(n,B); rep('   to Nov 20',[b for b in B if b['d']<'2026-11-21']); rep('   Nov 21 on',[b for b in B if b['d']>='2026-11-21'])
    c=[(b['g'],b['cp']) for b in B if b['cp'] is not None]
    if len(c)>4: a,z=S.ci(c); print(f"   power vs close {100*sum(x for _,x in c)/len(c):+.1f}% 90% [{100*a:+.1f},{100*z:+.1f}] n={len(c)}; log loss market {ll(B,lambda b:b['pm']):.4f} model {ll(B,lambda b:min(.99,(b['e']+1)/b['pr'])):.4f} blend {ll(B,lambda b:.9*b['pm']+.1*min(.99,(b['e']+1)/b['pr'])):.4f}")
print(len(S.games),'games',min(dates),max(dates))
for nm,mk in (('F4a first look',lambda c:run(OTH+[lambda z:z['ev']>=-c])),('F4b next look',fill)):
    print('==',nm); R={c:mk(c) for c in LIM}
    for c in LIM: full(f'whole rule at {c:.0%}',R[c])
    k2={K(z) for z in R[.02]}; k3={K(z) for z in R[.03]}|k2
    full('ADDED by 3%',[z for z in R[.03] if K(z) not in k2]); full('ADDED by 4%',[z for z in R[.04] if K(z) not in k2]); full('   of which only at 4%',[z for z in R[.04] if K(z) not in k3])
print('== F4c app log since Dec 13'); D=lambda o:1+o/100 if o>0 else 1+100/-o
L=[p for p in json.load(open(os.path.join(HERE,'../../fp_ledger.json')))['picks'] if p.get('sport','NBA')=='NBA' and p.get('mine') and p.get('p_market') and p['line']>=3 and (p['mine'].get('edge') or 0)>=.35 and p.get('gap',0)>=.2 and p.get('minutes',0)>=20 and p.get('n_books',0)>=4 and p['status'] in('WIN','LOSS','PUSH')]
for a,b in((-.02,9),(-.03,-.02),(-.04,-.03),(-9,-.04)):
    B=[p for p in L if a-1e-9<=p['p_market']*D(p['mine']['price'])-1<b-1e-9]; W=sum(p['status']=='WIN' for p in B); X=sum(p['status']=='LOSS' for p in B); c=[p['close_p_market']*D(p['mine']['price'])-1 for p in B if p.get('close_p_market') and not p.get('close_line_moved')]
    print(f"price {a:+.0%}..{b:+.0%}: {W}-{X} {sum(p['pnl'] for p in B):+.1f}u odds {sum(D(p['mine']['price']) for p in B)/max(1,len(B)):.2f} close {100*sum(c)/max(1,len(c)):+.1f}% n={len(c)}")
