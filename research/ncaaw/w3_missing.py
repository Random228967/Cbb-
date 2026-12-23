import sys,json,collections,random,math
sys.path.insert(0,'/tmp/w')
import m as M_
P=[.45,.05,1.0,100,3]; O,_=M_.run(P); BOX=json.load(open('/tmp/w/box.json')); random.seed(9)
# per season/team walk-forward known-out and hindsight missing values
def feats(lam):
    F={}
    for y in(2024,2025,2026,2027):
        B=BOX[str(y)]; H=collections.defaultdict(list); E=collections.defaultdict(lambda:[0,0]); nE=collections.Counter()
        for g in M_.S[y]:
            b=B.get(str(g[0]))
            if not b: continue
            r=[]
            for t in(g[2],g[3]):
                h=H[t]; now=b.get(str(t),[]); played={x[0] for x in now if x[1]>0}
                reg={}
                if len(h)>=3:
                    al=collections.defaultdict(list)
                    for gm in h:
                        for a,mi,gs,st in gm:
                            if mi>0: al[a].append((mi,gs))
                    rec={x[0] for gm in h[-8:] for x in gm if x[1]>0}
                    for a,v in al.items():
                        mm=sum(q[0] for q in v)/len(v)
                        if len(v)>=3 and mm>=15 and a in rec: reg[a]=(mm/40,sum(q[1] for q in v)/len(v)/10)
                last={x[0] for x in h[-1] if x[1]>0} if h else set()
                kn=[a for a in reg if a not in last]; hi=[a for a in reg if a not in played]
                S=lambda A:[sum(reg[a][k] for a in A) for k in(0,1)]
                k,hh=S(kn),S(hi); e=E[t]; r.append(([k[i]-e[i] for i in(0,1)],[hh[i]-e[i] for i in(0,1)],len(kn),len(hi),len(set(kn)&set(hi))))
                if played: E[t]=[e[i]+lam*(hh[i]-e[i]) for i in(0,1)]; H[t].append(now)
            F[g[0]]=r
    return F
LAM=(.05,.1,.2); FF={l:feats(l) for l in LAM}
x=[f for f in FF[.1].values()]; kn=sum(t[2] for f in x for t in f); both=sum(t[4] for f in x for t in f); print('known-out player-games',kn,'of which also missed today',both,f'{both/kn:.0%}; all missing today',sum(t[3] for f in x for t in f))
mae=lambda X:sum(abs(a-b) for a,b in X)/len(X)
def adj(g,l,k,B,hind=0): 
    f=FF[l].get(g[0]); return 0 if not f else -B*(f[0][hind][k]-f[1][hind][k])
best={}
for hind in(0,1):
    R=[]
    for l in LAM:
        for k in(0,1):
            for B in(0,1,2,3,4,5,6,8,10,12,15,18):
                R.append((mae([(pr+adj(g,l,k,B,hind),m) for y,g,pr,m,n in O if y in(2024,2025)]),l,k,B))
    R.sort(); best[hind]=R[0][1:]; print(['KNOWN','HINDSIGHT'][hind],'base',round(min(r[0] for r in R if r[3]==0),4),'best',R[:3])
def boot(rows,f,n=2000):
    D=collections.defaultdict(list)
    for r in rows: D[r['d']].append(r)
    D=list(D.values()); o=[]
    for _ in range(n): o.append(f([q for d in random.choices(D,k=len(D)) for q in d]))
    o.sort(); return o[int(.05*n)],o[int(.95*n)]
mean=lambda v:sum(v)/len(v) if v else float('nan')
for hind in(0,1):
    l,k,B=best[hind]; print('\n=====',['KNOWN BEFORE THE GAME','HINDSIGHT CEILING'][hind],'decay',l,'value',['minutes','box'][k],'B',B)
    if B==0: print('tuned to zero'); B=[r for r in (4,)][0]; print('showing B=4 for information')
    A=[]
    for y,g,pr,m,n in O:
        a=adj(g,l,k,B,hind); q=dict(y=y,d=g[1],pr=pr,m=m,a=a,g=g,ok=g[9] is not None and g[10] is not None and abs(g[9]-g[10])<=12 and g[9]!=0); A.append(q)
    for lab,ys in(('tuning 23-25',(2024,2025)),('2025-26',(2026,)),('2026-27',(2027,)),('TEST pooled',(2026,2027))):
        X=[q for q in A if q['y'] in ys and abs(q['a'])>=1]
        if not X: print(lab,'none'); continue
        d=lambda R:mean([abs(q['pr']+q['a']-q['m'])-abs(q['pr']-q['m']) for q in R]); lo,hi=boot(X,d)
        print(f'(1) {lab}: n={len(X)} miss base {mean([abs(q["pr"]-q["m"]) for q in X]):.2f} adj {mean([abs(q["pr"]+q["a"]-q["m"]) for q in X]):.2f} change {d(X):+.3f} [{lo:+.3f},{hi:+.3f}]')
    for T in(1,2,3):
      for lab,ys in(('tuning',(2024,2025)),('TEST',(2026,2027))):
        X=[]
        for q in A:
            if q['y'] in ys and q['ok'] and abs(q['a'])>=T:
                s=1 if q['a']>0 else -1; c=s*(q['m']+q['g'][9]); X.append(dict(d=q['d'],c=c,mv=s*(q['g'][9]-q['g'][10]),cc=s*(q['m']+q['g'][10])))
        if len(X)<20: print('(2)',T,lab,'n',len(X)); continue
        W=[x for x in X if x['c']]; wr=lambda R:mean([x['c']>0 for x in R if x['c']]); lo,hi=boot(X,wr); a,b=boot(X,lambda R:mean([x['mv'] for x in R])); CW=[x['cc']>0 for x in X if x['cc']]
        print(f'(2) |adj|>={T} {lab}: healthier side at OPEN {sum(x["c"]>0 for x in W)}-{sum(x["c"]<0 for x in W)} {wr(X):.1%} [{lo:.1%},{hi:.1%}] line move {mean([x["mv"] for x in X]):+.2f} [{a:+.2f},{b:+.2f}]; at close {mean(CW):.1%}')
    for lab,ys in(('tuning',(2024,2025)),('2025-26',(2026,)),('2026-27',(2027,)),('TEST',(2026,2027))):
        out=[]
        for use in(0,1):
            X=[]
            for q in A:
                if q['y'] in ys and q['ok']:
                    e=q['pr']+use*q['a']+q['g'][9]
                    if abs(e)>=3: s=1 if e>0 else -1; X.append((q['g'][0],s,s*(q['m']+q['g'][9]),s*(q['g'][9]-q['g'][10])))
            out.append(X)
        f=lambda X:f"{sum(x[2]>0 for x in X)}-{sum(x[2]<0 for x in X)} {sum(x[2]>0 for x in X)/max(1,sum(x[2]!=0 for x in X)):.1%} move {mean([x[3] for x in X]):+.2f}"
        k0={x[:2] for x in out[0]}; k1={x[:2] for x in out[1]}
        print(f'(3) 3+ bets {lab}: base {f(out[0])} | adjusted {f(out[1])} | dropped {f([x for x in out[0] if x[:2] not in k1])} | added {f([x for x in out[1] if x[:2] not in k0])}')
