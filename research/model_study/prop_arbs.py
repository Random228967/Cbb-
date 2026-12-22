# S9: two-book arbs and middles on NBA props at DraftKings / FanDuel / Fanatics (OddsPapi snapshots).
import sys,json,gzip,glob,os,collections
sys.argv=['x','/tmp/sp/papi_props','1999-01-01','1999-01-02']
import season_bt as S
names=S.names; ARB=[]; NEAR=[]; days=set(); ng=0
for f in sorted(glob.glob(f'{S.D}/2*.json.gz')):
    d=os.path.basename(f)[:10]
    if d<'2026-10-20' or not os.path.exists(f'{S.D}/box/{d}.json'): continue
    days.add(d); ng+=1; g=json.load(gzip.open(f)); H=g['hrs']; bx={S.cn(b[2]):b for b in json.load(open(f'{S.D}/box/{d}.json'))}; by=collections.defaultdict(lambda:collections.defaultdict(dict))
    for k,v in g['rows'].items():
        p,s,L,b=k.split('|')
        if b in S.MINE and p in names: by[(S.fl(names[p]),s)][b][float(L)]=v
    for (p,s),B in by.items():
        if len(B)<2: continue
        q=bx.get(p); x=q[3+S.IX[s]] if q and q[7] else None
        def best(i):
            Q={}
            for b,LS in B.items():
                P=sorted((L,v[0][i],v[1][i]) for L,v in LS.items() if v[0][i] and v[1][i]); pr=[(1/o)/(1/o+1/u) for _,o,u in P]
                if any(pr[j+1]>=pr[j]-.005 for j in range(len(pr)-1)): continue
                Q[b]=P
            r=None
            for b1,P1 in Q.items():
                for b2,P2 in Q.items():
                    if b1==b2: continue
                    for L1,o,_ in P1:
                        for L2,_,u in P2:
                            if L2>=L1 and (r is None or 1/o+1/u<r[0]): r=(1/o+1/u,L1,L2,o,u,b1,b2)
            return r
        R=[best(i) for i in range(len(H)-1)]
        for lst,ok in((ARB,lambda r:r and r[0]<.99),(NEAR,lambda r:r and .99<=r[0]<=1.01 and r[2]>r[1])):
            for i,r in enumerate(R):
                if ok(r):
                    nx=R[i+1] if i+1<len(R) else None; co=r[0]; so,su=(1/r[3])/co,(1/r[4])/co   # stakes split for an even payout, total 1
                    w=None if x is None else (so*r[3] if x>r[1] else so if x==r[1] else 0)+(su*r[4] if x<r[2] else su if x==r[2] else 0)-1
                    lst.append(dict(d=d,h=H[i],p=p,s=s,lock=1/co-1,mid=r[2]-r[1],w=w,stay=bool(nx and nx[1:3]==r[1:3] and nx[5:]==r[5:] and nx[0]<1),bk=(r[5],r[6]))); break
print(ng,'games',len(days),'days')
for n,L in(('LOCKED 1%+',ARB),('near-arb with a middle (cost/lock within 1%)',NEAR)):
    for t,Z in((n,L),('  still there at the next look',[a for a in L if a['stay']])):
        if not Z: print(t,0); continue
        w=[a['w'] for a in Z if a['w'] is not None]; l=sorted(a['lock'] for a in Z); print(f"{t:46s} n={len(Z)} ({7*len(Z)/len(days):.1f}/week) lock median {100*l[len(l)//2]:+.1f}% top10% {100*l[int(.9*len(l))]:+.1f}% | middles {sum(a['mid']>0 for a in Z)} hit both {sum(x>.3 for x in w)} | avg result {100*sum(w)/max(1,len(w)):+.2f}% of total stake",collections.Counter(a['bk'] for a in Z).most_common(3))
