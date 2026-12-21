# J7b (Dec 21 2026): US-book NBA points lines that differ from Pinnacle's, priced by translating Pinnacle. Input: ROW dump from a one-off probe.
# Usage: python3 pin_props_moment.py <dump file>
import sys, json, math, collections, numpy as np
imp=lambda o:-o/(-o+100) if o<0 else 100/(o+100); dec=lambda o:1+o/100 if o>0 else 1+100/-o
from statistics import NormalDist as N; Z=N()
R=[json.loads(l.split('ROW ',1)[1]) for l in open(sys.argv[1]) if 'ROW ' in l]
R=[r for r in R if r[3] is not None and r[4] is not None]; print('two-way rows',len(R),'with Pinnacle',sum(r[5] is not None for r in R))
nv=lambda o,u: imp(o)/(imp(o)+imp(u))
# slope check: same player, different books at different lines -> change in no-vig over prob per point, in z units vs normal model
by=collections.defaultdict(dict)
for b,w,L,o,u,*_ in R: by[w].setdefault(L,[]).append(nv(o,u))
sd=lambda m: math.sqrt(2.2*m+(.15*m)**2); pts=[]
for w,d in by.items():
    k=sorted(d)
    for a,b in zip(k,k[1:]):
        if b-a<=2: pts.append(((np.mean(d[a])-np.mean(d[b]))/(b-a), .3989/sd(a)))
pts=np.array(pts); print('per-point prob drop: books %.3f vs normal model %.3f (n=%d)'%(pts[:,0].mean(),pts[:,1].mean(),len(pts)))
scale=pts[:,0].mean()/pts[:,1].mean(); out=[]
for b,w,L,o,u,PL,po,pu,_ in R:
    if PL is None: continue
    f=nv(po,pu); mu=PL+sd(PL)*Z.inv_cdf(f)
    for nm,sc in(('model',1.0),('book slope',scale)):
        p=f+ (Z.cdf((mu-L)/sd(PL))-f)*sc
        for side,pp,pr in(('Over',p,o),('Under',1-p,u)): out.append((nm,abs(L-PL)>.1,b,w,side,L,pr,PL,po,pu,pp*dec(pr)-1))
mine=('draftkings','fanduel','fanatics')
for nm in('model','book slope'):
    for off in(False,True):
        for grp,fn in(('mine',lambda b:b in mine),('others',lambda b:b not in mine)):
            v=[x for x in out if x[0]==nm and x[1]==off and fn(x[2])]
            best={}   # best side per row
            for x in v: best[(x[2],x[3])]=max(best.get((x[2],x[3]),-9),x[-1])
            if best: print(f"{nm:10s} {'line differs' if off else 'same line  '} {grp:6s} rows {len(best)} | >=0: {np.mean([z>=0 for z in best.values()]):.0%} >=2%: {np.mean([z>=.02 for z in best.values()]):.0%} | mean best side {100*np.mean(list(best.values())):+.1f}%")
for x in sorted(out,key=lambda x:-x[-1])[:22]:
    if x[0]=='book slope': print('  ',x[2],x[3],x[4],x[5],x[6],'| pin',x[7],x[8],x[9],f'EV {100*x[-1]:+.1f}%')
