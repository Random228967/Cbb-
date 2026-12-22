import json,math,datetime as dt,collections,itertools,random
S={}; N={}
for y in(2024,2025,2026,2027):
    d=json.load(open(f'/tmp/w/{y}.json')); N.update(d['N']); seen=set(); G=[]
    for g in sorted(d['G'],key=lambda g:g[11]):
        if g[0] in seen or (g[4]==0 and g[5]==0): continue
        seen.add(g[0]); G.append(g)
    S[y]=G
# rating: daily-updated ridge-like online ratings. pred = r_h - r_a + hca*(1-neutral)
def run(p,years=(2024,2025,2026,2027)):
    k0,k1,carry,cap,hca=p; R=collections.defaultdict(float); out=[]
    for y in years:
        n=collections.Counter(); m=sum(R.values())/max(1,len(R)) if R else 0
        for t in list(R): R[t]=(R[t]-m)*carry
        G=S[y]; i=0
        while i<len(G):
            j=i
            while j<len(G) and G[j][1]==G[i][1]: j+=1
            up=[]
            for g in G[i:j]:
                h,a=g[2],g[3]; pr=R[h]-R[a]+(0 if g[6] else hca); m_=g[4]-g[5]; out.append((y,g,pr,m_,min(n[h],n[a])))
                e=m_-pr; e=cap*math.tanh(e/cap)
                kh=k1+(k0-k1)*math.exp(-n[h]/6); ka=k1+(k0-k1)*math.exp(-n[a]/6); up.append((h,kh*e)); up.append((a,-ka*e))
            for t,v in up: R[t]+=v; n[t]+=1
            i=j
    return out,R
if __name__=='__main__':
    for y in S: L=[g for g in S[y] if g[9] is not None]; print(y,'games',len(S[y]),'lined',len(L),'by month',dict(collections.Counter(g[1][4:6] for g in L)))
    best=[]
    for p in itertools.product((.2,.3,.4),(.08,.12,.16),(.6,.75,.9),(20,30,60),(3,4)):
        o,_=run(p,(2024,2025)); x=[abs(m-pr) for y,g,pr,m,n in o if y==2025]; best.append((sum(x)/len(x),p))
    best.sort(); print(best[:3]); json.dump(best[0][1],open('/tmp/w/p.json','w'))
    o,_=run(best[0][1])
    for y in S:
        X=[(abs(m-pr),abs(m+g[9]),abs(m+g[10])) for yy,g,pr,m,n in o if yy==y and g[9] is not None and g[10] is not None and abs(g[9]-g[10])<=12]
        print(y,'lined games avg miss: model %.2f open %.2f close %.2f n=%d'%(*[sum(c)/len(X) for c in zip(*X)],len(X)))
