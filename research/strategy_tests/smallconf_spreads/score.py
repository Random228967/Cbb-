import sys,pickle,math,numpy as np; sys.path.insert(0,'/tmp/bt'); from smallconf import Phi,imp,dec
P=pickle.load(open('/tmp/bt/preds.pkl','rb')); rng=np.random.default_rng(1)
bad=lambda o:o is None or abs(o)<100
pr=lambda o:-110. if bad(o) else float(o)
# share and SD on 2024-25 and earlier
F=[p for p in P if p['s']<=2025]; g=np.array([p['m']+p['so'][0] for p in F]); r=np.array([p['mar']+p['so'][0] for p in F]); B=float(g@r/(g@g)); SD=float(np.std(r-B*g)); se=SD/math.sqrt(g@g)
print('share %.3f +/- %.3f  SD %.2f  n %d'%(B,1.645*se,SD,len(F)))
def bets(Q,cut,mk,worse=0):
    o=[]
    for p in Q:
        L=p['so'] if mk=='s' else p['to']; C=p['sc'] if mk=='s' else p['tc']
        if not L: continue
        e=p['m']+L[0] if mk=='s' else p['t']-L[0]
        if abs(e)<cut: continue
        sg=1 if e>0 else -1; res=((p['mar']+L[0]) if mk=='s' else p['tot']-L[0])*sg-worse; a,b=pr(L[1]),pr(L[2]); mine=a if sg>0 else b
        pm=imp(a)/(imp(a)+imp(b)); pm=pm if sg>0 else 1-pm
        clv=None if not C else ((L[0]-C[0]) if mk=='s' else (C[0]-L[0]))*sg
        o.append((p['day'],np.sign(res),dec(mine),clv,Phi((B if mk=='s' else .38)*abs(e)/(SD if mk=='s' else 16.9)),pm))
    return o
def show(n,o):
    if not o: print(n,'none'); return
    d=np.array([x[0] for x in o]); w=np.array([x[1] for x in o]); dc=np.array([x[2] for x in o]); c=np.array([np.nan if x[3] is None else x[3] for x in o]); pm=np.array([x[4] for x in o]); pk=np.array([x[5] for x in o])
    u=np.where(w>0,dc-1,np.where(w<0,-1,0)); z=w!=0; W=int((w>0).sum()); L=int((w<0).sum()); ud=np.unique(d); ix={k:np.where(d==k)[0] for k in ud}; bs=[]
    for _ in range(3000):
        i=np.concatenate([ix[k] for k in rng.choice(ud,len(ud))]); a=w[i]; bs.append((u[i].mean(),np.nanmean(c[i]),(a>0).sum()/max(1,(a!=0).sum())))
    q=np.nanpercentile(bs,[5,95],axis=0); ll=lambda p:-np.mean(np.log(np.where(w[z]>0,p[z],1-p[z])))
    print(f"{n:34s} {W}-{L}-{int((~z).sum())} {W/max(1,W+L):.1%} ({q[0][2]:.1%} to {q[1][2]:.1%}) odds {dc.mean():.2f} BE {np.mean(1/dc):.1%} ROI {u.mean():+.1%} ({q[0][0]:+.1%} to {q[1][0]:+.1%}) CLV {np.nanmean(c):+.2f} ({q[0][1]:+.2f} to {q[1][1]:+.2f}) n{np.isfinite(c).sum()} LL {ll(pm):.4f} vs {ll(pk):.4f}")
T=[p for p in P if p['s']>=2026]
show('MAIN spreads 3+, 2025-26 on',bets(T,3,'s'))
for s in(2024,2025,2026,2027): show(f'  spreads 3+ {s-1}-{s%100}',bets([p for p in P if p['s']==s],3,'s'))
show('  MEAC spreads 3+, test',bets([p for p in T if p['meac']],3,'s')); show('  MEAC spreads 3+, all',bets([p for p in P if p['meac']],3,'s'))
show('  1 pt worse',bets(T,3,'s',1)); show('  2+ 2025-26',bets([p for p in P if p['s']==2026],2,'s')); show('  2+ test',bets(T,2,'s'))
for s in(2024,2025,2026,2027): show(f'  TOTALS 3+ {s-1}-{s%100}',bets([p for p in P if p['s']==s],3,'t'))
e=lambda Q,a,b:np.mean([abs(a(p)-b(p)) for p in Q]); Q=[p for p in T if p['sc']]
print('avg miss vs close: ours %.2f, opener %.2f | vs result: ours %.2f opener %.2f close %.2f n%d'%(e(Q,lambda p:-p['m'],lambda p:p['sc'][0]),e(Q,lambda p:p['so'][0],lambda p:p['sc'][0]),e(Q,lambda p:p['m'],lambda p:p['mar']),e(Q,lambda p:-p['so'][0],lambda p:p['mar']),e(Q,lambda p:-p['sc'][0],lambda p:p['mar']),len(Q)))
print('big opener-close moves (>8):',sum(abs(p['so'][0]-p['sc'][0])>8 for p in Q),'pinnacle rows',sum(bool(p['pin']) for p in T))
