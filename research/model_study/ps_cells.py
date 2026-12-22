exec(open('/tmp/ps_a.py').read().split("for t in(.0,")[0])
def ci(B):
    g=collections.defaultdict(list); [g[b[0]].append(b[13]) for b in B]; K=list(g); v=sorted((lambda S:sum(S)/len(S))([x for _ in K for x in g[random.choice(K)]]) for _ in range(1000)); return f"[{100*v[50]:+.1f},{100*v[950]:+.1f}]"
C={'C1 line 1+ better, edge 5%+':lambda r:ok(r) and r[11]>=.99 and r[9]>=.05,'C2 edge 5%+':lambda r:ok(r) and r[9]>=.05,'C3 edge 8%+':lambda r:ok(r) and r[9]>=.08}
idx={(r[0],r[2],r[3],r[4],r[6],r[7]):r for r in R}; H=sorted({r[7] for r in R},reverse=True)
for n,F in C.items():
    B=first(F); print('==',n,st(B),ci(B),'games',len({b[0] for b in B}))
    for b in S if False else('draftkings','fanduel','fanatics'): G=[x for x in B if x[4]==b]; print('  ',b,st(G),ci(G) if len(G)>30 else '')
    for s in'PRAT': print('   stat',s,st([x for x in B if x[3]==s]))
    for a,z in((5,10),(2,4),(1,1.5),(.4,.8)): print('   hours',a,z,st([x for x in B if a<=x[7]<=z]))
    # was the same price+line at that book one snapshot earlier (old gap) and is it still there at the next snapshot (survives)?
    e=collections.Counter(); surv=[];gone=[];
    for x in B:
        i=H.index(x[7]); nx=idx.get((x[0],x[2],x[3],x[4],x[6],H[i+1])) if i+1<len(H) else None
        (surv if nx and nx[5]==x[5] and abs(nx[8]-x[8])<.03 else gone).append(x)
    print('   still there at next look',st(surv)); print('   gone by next look',st(gone))
    for lo,hi in((.05,.08),(.08,.15),(.15,9)): print('   claim',lo,hi,st([x for x in B if lo<=x[9]<hi]))
