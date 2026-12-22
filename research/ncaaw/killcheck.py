import sys,contextlib,io; sys.path.insert(0,'/tmp/w')
from m import *; P=json.load(open('p.json')); O,R=run(P); random.seed(8)
Q=[]
for y,g,pr,m,n in O:
    if y<2026 or not g[9] or g[10] is None: continue
    Q.append((y,g,pr,m,n))
def score(H,T=3,pick='open',years=(2026,2027),fav=None,drop=True):
    # H = points worse than the open; or 'mid','close'. Decision made at the number actually bet.
    r=[];day=collections.defaultdict(list)
    for y,g,pr,m,n in Q:
        if y not in years or (drop and abs(g[9]-g[10])>12): continue
        op,cl=g[9],g[10]; s=1 if pr+op>0 else -1
        if H=='mid': L=(op+cl)/2; 
        elif H=='close': L=cl
        elif H=='q75': L=op+.75*(cl-op)
        else: L=op-s*H
        if H in('mid','close','q75'): s=1 if pr+L>0 else -1
        if s*(pr+L)<T: continue
        f=(L<0)==(s>0)
        if fav is not None and f!=fav: continue
        c=s*(m+L)
        if abs(c)<1e-9: continue
        r.append(c>0); day[g[1]].append(c>0)
    n=len(r)
    if n<20: return f'n={n}'
    D=list(day.values()); o=[]
    for _ in range(2000):
        x=random.choices(D,k=len(D)); o.append(sum(map(sum,x))/sum(map(len,x)))
    o.sort(); p=sum(r)/n; return f'{sum(r)}-{n-sum(r)} {100*p:.1f}% by-day [{100*o[100]:.1f},{100*o[1900]:.1f}] ROI {100*(p*1.909-1):+.1f}%'
for h in(0,.5,1,1.5,2,3,'mid','q75','close'): print('number',h if isinstance(h,str) else f'{h} worse than open','| all',score(h),'| 25-26',score(h,years=(2026,)),'| 26-27',score(h,years=(2027,)))
print('favorites only, 1.5 worse',score(1.5,fav=True),'| dogs',score(1.5,fav=False)); print('keep corrupted closes',score(0,drop=False))
# robustness to parameters (nearby settings, no choosing)
base=Q
for p in((.3,.08,.9,60,3),(.45,.05,1.0,100,3),(.4,.1,.75,30,4),(.2,.05,.9,40,3),(.55,.08,.85,60,2.5)):
    O2,_=run(p); Q=[(y,g,pr,m,n) for y,g,pr,m,n in O2 if y>=2026 and g[9] and g[10] is not None]; print('params',p,score(0),'| 1.5 worse',score(1.5))
Q=base
# how much info beyond the open: regress margin on open and model; and does the close already contain it
for nm_,ix in(('open',9),('close',10)):
    X=[(-g[ix],pr,m) for y,g,pr,m,n in Q if abs(g[9]-g[10])<=12]
    a=[(pr-o,m-o) for o,pr,m in X]; b=sum(x*y for x,y in a)/sum(x*x for x,y in a); se=(sum((y-b*x)**2 for x,y in a)/len(a)/sum(x*x for x,y in a))**.5
    print(f'model weight beyond the {nm_}: {b:.3f} ± {1.645*se:.3f}')
print('by games played (min):',{k:score(0) for k in()} )
for lo,hi in((0,3),(3,8),(8,40)):
    sv=Q; Q=[q for q in sv if lo<=q[4]<hi]; print('games played',lo,hi,score(0)); Q=sv
