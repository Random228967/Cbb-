# S3: score the college AGREE replay (auto/cbb_replay.mjs). PRIMARY (frozen): totals + moneylines, Pinnacle >= 2.5%, others >= 1%, bet 3 min after it appears if still up, value vs Pinnacle's last price.
import json,glob,os,re,random,collections,datetime as dt,sys
D='/tmp/sp/papi_cbb'; random.seed(6)
def nm(x): return re.sub(r'[^a-z0-9 ]','',x.lower().replace("&",'and')).replace(' state ',' st ').strip()
sc={}
for f in glob.glob(f'{D}/scores/*.json'): sc[os.path.basename(f)[:10]]=json.load(open(f))
def tok(x): return set(nm(x).split())
def result(d,p1,p2):
    best=None
    for g in sc.get(d,[]):
        for a,b in((0,1),(1,0)):
            u,v=g[a],g[b]; s=len(tok(p1)&tok(u[0]))/len(tok(p1)|tok(u[0]))+len(tok(p2)&tok(v[0]))/len(tok(p2)|tok(v[0]))
            if best is None or s>best[0]: best=(s,u[2],v[2],min(len(tok(p1)&tok(u[0])),len(tok(p2)&tok(v[0]))))
    return (best[1],best[2]) if best and best[0]>=1.2 and best[3]>=1 else None
E=[]; ng=0; nores=0; games=set()
for f in sorted(glob.glob(f'{D}/2*.json')):
    j=json.load(open(f)); d=os.path.basename(f)[:10]; ng+=1; r=result(d,j['p1'],j['p2']); nores+=r is None
    for e in j['eps']:
        w=None
        if r:
            a,b=r; m={'m':a-b,'s':a-b+e['L'],'t':a+b-e['L']}[e['mk']]; m=m if e['s']==0 else -m; w=0 if m==0 else e['pr']-1 if m>0 else -1
        E.append(dict(e,g=j['id'],d=d,w=w))
def ci(P):
    g=collections.defaultdict(list); [g[a].append(b) for a,b in P]; K=list(g); v=sorted((lambda S:sum(S)/len(S))([x for _ in K for x in g[random.choice(K)]]) for _ in range(2000)); return v[100],v[1900]
def show(n,B):
    c=[(b['g'],b['clv']) for b in B if b['clv'] is not None]; q=[(b['g'],b['w']) for b in B if b['w'] is not None]
    if len(c)<8 or len(q)<8: print(f'{n:44s} n={len(B)}'); return
    a,z=ci(c); a2,z2=ci(q); W=sum(x>0 for _,x in q); print(f"{n:44s} n={len(B):4d} vs Pinnacle close {100*sum(x for _,x in c)/len(c):+.1f}% [{100*a:+.1f},{100*z:+.1f}] | {W}-{sum(x<0 for _,x in q)} ROI {100*sum(x for _,x in q)/len(q):+.1f}% [{100*a2:+.1f},{100*z2:+.1f}] per game {len(B)/ng:.2f}")
def first(F,d=3,pin=.025,con=.01):
    o={}
    for e in sorted(E,key=lambda e:-e['t']):
        if e['ep']>=pin and e['ec']>=con and e['life']>d and F(e): o.setdefault((e['g'],e['mk'],e['s']),e)
    return list(o.values())
if __name__=='__main__':
    print(ng,'games, no final score',nores,', episodes',len(E)); tm=lambda e:e['mk']!='s'
    show('PRIMARY totals+ML, 3 min',first(tm)); show('spreads, 3 min',first(lambda e:e['mk']=='s'))
    for d in(0,1,5,10,30): show(f'  totals+ML, {d} min',first(tm,d))
    show('  totals',first(lambda e:e['mk']=='t')); show('  moneylines',first(lambda e:e['mk']=='m'))
    for b in('draftkings','fanduel','fanatics'): show('  '+b,first(lambda e:tm(e) and e['b']==b))
    for p,c in((.015,0),(.035,.01),(.05,.01),(.05,.03)): show(f'  Pinnacle {p:.1%}+, others {c:.0%}+',first(tm,3,p,c))
    L=[e['life'] for e in first(tm,0)]; L.sort(); print('minutes the price lasts: median',L[len(L)//2] if L else None,'share up 3+ min',round(sum(x>3 for x in L)/max(1,len(L)),2))
