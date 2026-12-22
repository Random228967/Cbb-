import sys,json,glob,math,collections,random,numpy as np
D='/tmp/od/papi_props'; R='/tmp/cbb/research/model_study'
src=open(R+'/season_bt.py').read().replace("if ('a',side) not in done and j==(0 if mu>=L else 1):","if ('a',side) not in done:")
sys.argv=['x',D,'2026-01-01','2026-12-20']; g={'__name__':'lib'}; exec(compile(src,'bt','exec'),g)
cn=g['cn']; IX=g['IX']
hist=collections.defaultdict(list); teamgames=collections.defaultdict(list); feat={}
for f in sorted(glob.glob(D+'/box/*.json')):
    d=f[-15:-5]; rows=json.load(open(f))
    try: fp={cn(p[0]):p for p in json.load(open(f'{D}/fp/{d}.json'))['p']}
    except FileNotFoundError: fp={}
    teams=collections.defaultdict(list)
    for r in rows: teams[r[1]].append(r)
    for t,rs in teams.items():
        rot={}
        for gm in teamgames[t][-5:]:
            for n,m in gm.items(): rot.setdefault(n,[]).append(m)
        out=[n for n,m in rot.items() if len(m)>=2 and np.mean(m)>=18 and (n not in fp or fp[n][6]<5)]
        miss=sum(np.mean(rot[n]) for n in out)
        for r in rs:
            n=cn(r[2]); h=[x for x in hist[n] if x[7]]
            if len(h)>=5: feat[(d,n)]=dict(l5=np.mean([x[3:7] for x in h[-5:]],axis=0),l20=np.mean([x[3:7] for x in h[-20:]],axis=0),m5=np.mean([x[7] for x in h[-5:]]),m20=np.mean([x[7] for x in h[-20:]]),miss=miss,fpm=fp[n][6] if n in fp else None)
    for t,rs in teams.items(): teamgames[t].append({cn(r[2]):r[7] for r in rs if r[7]})
    for r in rows:
        if r[7]: hist[cn(r[2])].append(r)
rows=[]; seen=set()
for b in g['every']:
    k=(b['g'],b['p'],b['s']); f=feat.get((b['d'],b['p']))
    if not f or b['nb']<2 or f['fpm'] is None: continue
    rows.append((b,f))
two=collections.defaultdict(dict)
for b,f in rows: two[(b['g'],b['p'],b['s'])][b['side']]=(b,f)
P=list(two.values())
def one(e):
    b,f=e.get('O') or e.get('U'); s=b['s']; i=IX[s]; L=b['L']; sc=math.sqrt(max(L,2))
    mu=L+(b['gap'] if b['side']=='O' else -b['gap'])*max(L,.5)
    fpg=(mu-L)/sc; a=(f['l5'][i]-L)/sc; c=(f['l20'][i]-L)/sc; mt=(f['m5']-f['m20'])/10; fm=(f['fpm']-f['m20'])/10; ms=f['miss']/48
    base=[1,fpg,a,c,mt,fm,ms,ms*fpg,fm*fpg]
    x=base+[v*(s==t) for t in 'RAT' for v in (1,fpg,c)]
    over=None
    if b['w']!=0: over=int((b['w']>0)==(b['side']=='O'))
    pm=b['pm'] if b['side']=='O' else 1-b['pm']
    return dict(x=x,y=over,off=math.log(pm/(1-pm)),d=b['d'],g=b['g'],s=s,L=L,fpg=mu-L,sides=e)
Q=[one(e) for e in P]
tr=[q for q in Q if q['d']<'2026-07' and q['y'] is not None]; te=[q for q in Q if q['d']>'2026-07' and next(iter(q['sides'].values()))[0]['nb']>=4]
def fit(T,lam):
    X=np.array([q['x'] for q in T]); y=np.array([q['y'] for q in T]); o=np.array([q['off'] for q in T]); w=np.zeros(X.shape[1]); I=np.eye(len(w))*lam; I[0,0]=0
    for _ in range(25):
        p=1/(1+np.exp(-(o+X@w))); w+=np.linalg.solve((X*(p*(1-p))[:,None]).T@X+I, X.T@(y-p)-I@w)
    return w
def ll(w,T): T=[q for q in T if q['y'] is not None]; p=1/(1+np.exp(-(np.array([q['off'] for q in T])+np.array([q['x'] for q in T])@w))); y=np.array([q['y'] for q in T]); return float(-np.mean(y*np.log(p)+(1-y)*np.log(1-p)))
cut='2026-03-01'; best=min((1,10,30,100,300,1000,3000),key=lambda l:ll(fit([q for q in tr if q['d']<cut],l),[q for q in tr if q['d']>=cut]))
w=fit(tr,best); z=np.zeros_like(w)
print('train props',len(tr),'test',len(te),'lambda',best)
print('log loss test: market',round(ll(z,te),5),'model',round(ll(w,te),5))
print('weights',dict(zip('c fp last5 last20 mintrend fpmin missing missXfp fpminXfp'.split(),np.round(w[:9],3))))
def roi(n,B):
    if len(B)<30: print(f'{n:30s} n={len(B)}'); return
    a,c=g['ci']([(b['g'],b['w']) for b in B]); d=[b for b in B if b['w']]
    print(f"{n:30s} n={len(B):5d} win {100*sum(b['w']>0 for b in d)/len(d):.1f}% ROI {100*sum(b['w'] for b in B)/len(B):+.1f} [{100*a:+.1f},{100*c:+.1f}]")
def picks(T,w):
    out=[]
    for q in T:
        p=1/(1+math.exp(-(q['off']+float(np.dot(q['x'],w)))))
        c=[((p if s=='O' else 1-p)*b['pr']-1,b) for s,(b,f) in q['sides'].items()]
        e,b=max(c,key=lambda t:t[0]); out.append((e,b,q))
    return out
for name,T in (('TRAIN (learned from these)',tr),('TEST this season (never seen)',te)):
    print('--',name)
    A=picks(T,w)
    for t in (0,.02,.05,.08,.12):
        B=[(b,q) for e,b,q in A if e>=t]; roi(f'edge>={t:.0%}',[b for b,q in B])
        if t in(.02,.05):
            for sd in 'OU': roi(f'   {sd}',[b for b,q in B if b['side']==sd])
            for s in 'PRAT': roi(f'   stat {s}',[b for b,q in B if b['s']==s])
for name,a,z2 in(('Jan-Apr',0,'2026-07'),('Oct-Dec','2026-07','2027')):
    for sd in 'UO':
        B=[q['sides'][sd][0] for q in Q if q['s']=='P' and str(a)<q['d']<z2 and sd in q['sides'] and 3<=(q['fpg'] if sd=='O' else -q['fpg'])<5]
        roi(f'LEAD pts gap3-5 {sd} {name}',B)
for nm,a,z2 in(('JanApr','0','2026-07'),('OctDec','2026-07','2027')):
    E_=[b for b in g['every'] if a<b['d']<z2]
    print(nm,'raw',len(E_),'nb',sorted(collections.Counter(b['nb'] for b in E_).items()),'withfeat',sum((b['d'],b['p']) in feat for b in E_),'fpm',sum(feat.get((b['d'],b['p']),{}).get('fpm') is not None for b in E_))
print('-- avg miss, this season (own projection = line + least-squares correction learned last season)')
X=np.array([q['x'] for q in tr]); 
for s in 'PRAT':
    act={}
    def A(q):
        b=next(iter(q['sides'].values()))[0]; r=g['day'](b['d'])[1][b['p']]; return r[3+IX[s]]
    a=[q for q in tr if q['s']==s]; t=[q for q in te if q['s']==s]
    Xa=np.array([q['x'] for q in a]); ya=np.array([A(q)-q['L'] for q in a]); v=np.linalg.solve(Xa.T@Xa+np.eye(Xa.shape[1])*100,Xa.T@ya)
    y=np.array([A(q) for q in t]); L=np.array([q['L'] for q in t]); fpm=L+np.array([q['fpg'] for q in t]); own=L+np.array([q['x'] for q in t])@v
    print(s,len(a),len(t),'line',round(float(np.mean(abs(y-L))),3),'fp',round(float(np.mean(abs(y-fpm))),3),'own',round(float(np.mean(abs(y-own))),3))
