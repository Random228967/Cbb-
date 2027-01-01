# RINK1 (Jan 1 2027): rule in EXPLORATION_LOG. Usage: rink1.py <folder with live_mu.csv.gz>
import sys,gzip,csv,collections,math,numpy as np
R=[r for r in csv.DictReader(gzip.open(sys.argv[1]+'/live_mu.csv.gz','rt'))]; lg=math.lgamma
def ll(y,m,r=20.): return lg(y+r)-lg(r)-lg(y+1)+r*math.log(r/(r+m))+y*math.log(m/(r+m))
for r in R: r['y']=float(r['shots']);r['m']=float(r['mu']);r['a']=r['t'] if r['h']=='1' else r['o']
R.sort(key=lambda r:r['d']); days=collections.defaultdict(list); [days[r['d']].append(r) for r in R]
def run(K):
    Y=collections.Counter();M=collections.Counter();out=[]
    for d in sorted(days):
        for r in days[d]:
            if r['m']>=1.2: f=(Y[r['a']]+K)/(M[r['a']]+K); out.append((d,r['a'],r['h'],ll(r['y'],r['m']*f)-ll(r['y'],r['m']),f))
        for r in days[d]: Y[r['a']]+=r['y'];M[r['a']]+=r['m']
    return out
A={K:run(K) for K in(300,1000,3000)}
for K,o in A.items(): print(K,'choose Jan-Apr 2026 gain/player x1e5',round(1e5*np.mean([x[3] for x in o if '2026-01'<=x[0]<'2026-07']),1))
K=max(A,key=lambda K:np.mean([x[3] for x in A[K] if '2026-01'<=x[0]<'2026-07'])); T=[x for x in A[K] if x[0]>'2026-09']; rng=np.random.default_rng(1)
for nm,Z in(('all',T),('visitors',[x for x in T if x[2]=='0'])):
    g=collections.defaultdict(list);[g[x[0],x[1]].append(x[3]) for x in Z]; a=np.array([(sum(v),len(v)) for v in g.values()]); z=a[rng.integers(0,len(a),(2000,len(a)))].sum(1);q=np.percentile(z[:,0]/z[:,1],[5,95]); print('K',K,nm,'n',len(Z),'gain x1e5',round(1e5*a[:,0].sum()/a[:,1].sum(),1),'90%',(1e5*q).round(1))
last={x[1]:x[4] for x in T}; print(sorted(((round(v,3),k) for k,v in last.items()))[:4],sorted(((round(v,3),k) for k,v in last.items()))[-4:])
