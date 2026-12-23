import json,gzip,glob,csv,collections,math,random,itertools
import numpy as np
random.seed(5)
G={}
for f in sorted(glob.glob('/tmp/od2/espn/*.jsonl.gz')):
    for l in gzip.open(f,'rt'):
        g=json.loads(l); d=g['day']; y=int(d[:4])+(int(d[4:6])>=8)
        if y>=2023 and g['home'].get('score') is not None and int(g['home']['score'])+int(g['away']['score'])>0: G[str(g['id'])]=dict(id=str(g['id']),d=d,y=y,h=g['home']['id'],a=g['away']['id'],hs=int(g['home']['score']),as_=int(g['away']['score']),nu=int(bool(g['neutral'])),o=None,c=None)
fl=lambda s:float(s) if s not in('',None) else None
for r in csv.DictReader(gzip.open('/tmp/od2/research/espn_open_close.csv.gz','rt')):
    g=G.get(r['id'])
    if g: g['o'],g['c']=fl(r['open_spread']),fl(r['close_spread'])
S=collections.defaultdict(list)
for g in sorted(G.values(),key=lambda g:(g['d'],g['id'])): S[g['y']].append(g)
print({y:(len(v),sum(g['o'] is not None and g['c'] is not None for g in v)) for y,v in S.items()})
def days(v):
    for d,x in itertools.groupby(v,key=lambda g:g['d']): yield list(x)
def online(k0,k1,carry,hca):
    R=collections.defaultdict(float); P={}
    for y in sorted(S):
        for t in R: R[t]*=carry
        n=collections.Counter()
        for D in days(S[y]):
            up=[]
            for g in D:
                pr=R[g['h']]-R[g['a']]+(0 if g['nu'] else hca); P[g['id']]=pr; e=g['hs']-g['as_']-pr; e=25*math.tanh(e/25)
                for t,s in((g['h'],1),(g['a'],-1)): up.append((t,s*e*(k1+(k0-k1)*math.exp(-n[t]/6))))
            for t,v in up: R[t]+=v; n[t]+=1
    return P
def ridge(lam,carry,hca):
    ids=sorted({t for v in S.values() for g in v for t in(g['h'],g['a'])}); ix={t:i for i,t in enumerate(ids)}; prior=np.zeros(len(ids)); P={}
    for y in sorted(S):
        A=lam*np.eye(len(ids)); b=lam*prior; r=prior.copy()
        for D in days(S[y]):
            for g in D: P[g['id']]=r[ix[g['h']]]-r[ix[g['a']]]+(0 if g['nu'] else hca)
            for g in D:
                i,j=ix[g['h']],ix[g['a']]; m=g['hs']-g['as_']-(0 if g['nu'] else hca); m=30*math.tanh(m/30); A[i,i]+=1;A[j,j]+=1;A[i,j]-=1;A[j,i]-=1;b[i]+=m;b[j]-=m
            r=np.linalg.solve(A,b)
        prior=carry*r
    return P
def offdef(k0,k1,carry,hca):
    O=collections.defaultdict(float);Df=collections.defaultdict(float);mu=72.;P={}
    for y in sorted(S):
        for t in list(O): O[t]*=carry; Df[t]*=carry
        n=collections.Counter()
        for D in days(S[y]):
            up=[]
            for g in D:
                h,a=g['h'],g['a']; q=0 if g['nu'] else hca/2; ph=mu+O[h]-Df[a]+q; pa=mu+O[a]-Df[h]-q; P[g['id']]=ph-pa; eh,ea=g['hs']-ph,g['as_']-pa
                kh=k1+(k0-k1)*math.exp(-n[h]/6); ka=k1+(k0-k1)*math.exp(-n[a]/6); up.append((h,a,kh*eh,ka*eh,ka*ea,kh*ea)); mu+=.0005*(eh+ea)
            for h,a,oh,da,oa,dh in up: O[h]+=oh; Df[a]-=da; O[a]+=oa; Df[h]-=dh; n[h]+=1; n[a]+=1
    return P
T=[g for y in(2023,2024) for g in S[y]]
err=lambda P:sum(abs(P[g['id']]-g['hs']+g['as_']) for g in T)/len(T)
def tune(f,grid):
    b=min(((err(f(*p)),p) for p in grid)); print(f.__name__,b); return f(*b[1])
PP=[tune(online,itertools.product((.25,.35),(.06,.09),(.6,.8),(2.5,3.2))),tune(ridge,itertools.product((1.,3.),(.5,.75),(2.5,3.2))),tune(offdef,itertools.product((.2,.3),(.05,.08),(.6,.8),(2.5,3.2)))]
def boot(X,f,n=2000):
    D=collections.defaultdict(list)
    for x in X: D[x['d']].append(x)
    D=list(D.values()); o=sorted(f([q for d in random.choices(D,k=len(D)) for q in d]) for _ in range(n)); return o[int(.05*n)],o[int(.95*n)]
wr=lambda R:sum(x['c']>0 for x in R)/max(1,sum(x['c']!=0 for x in R)); mv=lambda R:sum(x['mv'] for x in R)/len(R)
def pick(ys,line,rule,lo=.5,hi=99):
    X=[]
    for y in ys:
        for g in S[y]:
            if g['o'] is None or g['c'] is None or abs(g['o']-g['c'])>12: continue
            L=g[line]
            if L==0 or not lo<=abs(L)<=hi: continue
            s=1 if L>0 else -1         # the underdog: home if home spread > 0
            if rule and not all(s*P[g['id']]>0 for P in PP): continue
            X.append(dict(d=g['d'],c=s*(g['hs']-g['as_']+L),mv=s*(g['o']-g['c']),w=s*(g['hs']-g['as_'])>0,L=abs(L)))
    return X
def sh(l,X):
    if len(X)<20: print(l,'n',len(X)); return
    a,b=boot(X,wr); c,d=boot(X,mv); w=sum(x['c']>0 for x in X); q=sum(x['c']<0 for x in X); print(f'{l}: {w}-{q} {wr(X):.1%} [{a:.1%},{b:.1%}] ROI at -110 {100*(wr(X)*1.909-1):+.1f}% | line move toward it {mv(X):+.2f} [{c:+.2f},{d:+.2f}] | avg dog +{sum(x["L"] for x in X)/len(X):.1f}')
for line,l in(('o','OPEN'),('c','CLOSE')):
    for ys,t in(((2024,),'2023-24 (tuning)'),((2025,),'2024-25'),((2026,),'2025-26'),((2027,),'2026-27 to Nov 29'),((2025,2026,2027),'TEST ALL')): sh(f'{l} rule {t}',pick(ys,line,1))
    X=pick((2025,2026,2027),line,1); sh(f'{l} blind dogs +0.5 to +4 TEST',pick((2025,2026,2027),line,0,.5,4))
print('claim 76-34: chance of 76+ of 110 if true rate is 52.4% ',sum(math.comb(110,k)*.524**k*.476**(110-k) for k in range(76,111)))
