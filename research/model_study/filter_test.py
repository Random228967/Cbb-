# F1 (Dec 26 2026, rules in EXPLORATION_LOG.md): do the NBA prop filters work, and does any change beat them? Usage: filter_test.py <papi_props dir>
import sys,random,collections,itertools,math,os
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__))); D=sys.argv[1]; A,Z,MODE=(sys.argv+['2026-10-20','2026-12-31','full'][len(sys.argv)-2:])[2:5]; sys.argv=['x',D,A,Z]
import season_bt as S
LK=collections.defaultdict(list); med=S.med; nov=lambda v:(1/v[0])/(1/v[0]+1/v[1]); dates=[]
def pw(v):   # power no-vig chance of the Over
    a,b=1/v[0],1/v[1]; lo,hi=.3,3
    for _ in range(30):
        k=(lo+hi)/2; lo,hi=(k,hi) if a**k+b**k>1 else (lo,k)
    return a**k
for d,g in S.games:
    fp,bx=S.day(d); H=g['hrs']; by=collections.defaultdict(dict); dates.append(d)
    for k,v in g['rows'].items():
        pid,s,L,b=k.split('|'); n=S.names.get(pid)
        if n and s in S.IX: by[(S.fl(n),s)].setdefault(float(L),{})[b]=v
    for (p,s),LN in by.items():
        q=bx.get(p); r=fp.get(p)
        if not q or not q[7] or not r: continue
        x=q[3+S.IX[s]]; mu=r[2+S.IX[s]]
        def at(i): 
            o={}
            for L,B in LN.items():
                c={b:(v[0][i],v[1][i]) for b,v in B.items() if b!='pinnacle' and v[0][i] and v[1][i]}
                if c: o[L]=c
            return o
        last=at(len(H)-1); close={L:med([nov(v) for v in c.values()]) for L,c in last.items() if len(c)>=2}
        closep={L:med([pw(v) for v in c.values()]) for L,c in last.items() if len(c)>=2}
        for i in sorted(range(len(H)),key=lambda i:-H[i]):
            h=H[i]
            if h>10 or h<.5: continue
            us=at(i)
            if not us: continue
            L=max(us,key=lambda l:(len(us[l]),-abs(.5-med([nov(v) for v in us[l].values()])))); c=us[L]; m=med([nov(v) for v in c.values()]); po=S.pover(mu,L,S.K[s])
            for j,sd in enumerate('OU'):
                my=[(c[b][j],b) for b in S.MINE if b in c]
                if not my: continue
                pr,b=max(my); pm=m if j==0 else 1-m; cq=close.get(L); cq=None if cq is None else (cq if j==0 else 1-cq)
                LK[(g['id'],p,s,sd)].append(dict(p=p,cp=None if closep.get(L) is None else (closep[L] if j==0 else 1-closep[L])*pr-1,g=g['id'],d=d,s=s,side=sd,L=L,h=h,pr=pr,b=b,pm=pm,ev=pm*pr-1,e=po[j]*pr-1,gap=(mu-L)/max(L,.5)*(1 if j==0 else -1),min=r[6],nb=len(c),w=0 if x==L else (pr-1 if (x>L)==(j==0) else -1),cv=None if cq is None else cq*pr-1))
LIVE=dict(line=lambda z:z['L']>=3,edge=lambda z:z['e']>=.35,gap=lambda z:z['gap']>=.2,minutes=lambda z:z['min']>=20,books=lambda z:z['nb']>=4,odds=lambda z:1.4<=z['pr']<=3.5,price=lambda z:z['ev']>=-.02)
def run(fs): return [z for v in LK.values() for z in [next((z for z in v if all(f(z) for f in fs)),None)] if z]
random.seed(7)
def rep(n,B):
    if len(B)<5: print(f'{n:34s} n={len(B)}'); return
    a,z=S.ci([(b['g'],b['w']) for b in B]); c=[(b['g'],b['cv']) for b in B if b['cv'] is not None]; ca,cz=S.ci(c) if len(c)>4 else (0,0); W=sum(b['w']>0 for b in B); L=sum(b['w']<0 for b in B)
    print(f"{n:34s} n={len(B):5d} {W}-{L} {100*W/(W+L):.1f}% odds {sum(b['pr'] for b in B)/len(B):.2f} units {sum(b['w'] for b in B):+7.1f} ROI {100*sum(b['w'] for b in B)/len(B):+5.1f}% [{100*a:+.1f},{100*z:+.1f}] vs close {100*sum(x for _,x in c)/max(1,len(c)):+.1f}% [{100*ca:+.1f},{100*cz:+.1f}] (n={len(c)}) power {100*sum(b['cp'] for b in B if b['cp'] is not None)/max(1,len(c)):+.1f}%")
print(len(S.games),'games',min(dates),max(dates)); base=run(LIVE.values()); rep('LIVE rule',base); K=lambda z:(z['g'],z['p'],z['s'],z['side'])
print('-- F1a: remove one filter; "blocked" = bets that filter alone stops')
bk={K(z) for z in base}
for n in LIVE:
    B=run([f for m,f in LIVE.items() if m!=n]); rep(f'without {n}',B); rep(f'   blocked by {n}',[z for z in B if K(z) not in bk])
print('-- F1d: line and gap filters, by half')
for n in('line','gap'):
    X=[z for z in run([f for m,f in LIVE.items() if m!=n]) if K(z) not in bk]
    rep(f'blocked by {n}, to Nov 20',[z for z in X if z['d']<'2026-11-21']); rep(f'blocked by {n}, Nov 21 on',[z for z in X if z['d']>='2026-11-21'])
    for s_ in 'PRAT': rep(f'   {n} {s_}',[z for z in X if z['s']==s_])
    for sd in 'OU': rep(f'   {n} side {sd}',[z for z in X if z['side']==sd])
if MODE!='full': sys.exit()
print('-- F1b: change search'); T='2026-11-21'
fixed=[LIVE[k] for k in('line','minutes','books','odds')]; cells=[]
for g,e,sd,st in itertools.product((-9,-.05,-.04,-.03,-.02,-.01,0),(0,.1,.2,.35,.5),('OU','O','U'),('PRA T','P','R','A')):
    B=run(fixed+[lambda z,g=g,e=e,sd=sd,st=st:z['ev']>=g and z['e']>=e and z['gap']>=(.2 if e>=.2 else 0) and z['side'] in sd and z['s'] in st]); cells.append(((g,e,sd,st),[b for b in B if b['d']<T],[b for b in B if b['d']>=T]))
val=lambda B:(lambda c:sum(c)/len(c) if c else -1)([b['cv'] for b in B if b['cv'] is not None]); U=lambda B:sum(b['w'] for b in B)
ok=[c for c in cells if len(c[1])>=50 and val(c[1])>=-.02]; ok.sort(key=lambda c:-U(c[1])); print(len(cells),'cells,',len(ok),'eligible')
for c in ok[:6]: print(c[0]); rep('  train',c[1]); rep('  holdout',c[2])
rep('LIVE train',[b for b in base if b['d']<T]); rep('LIVE holdout',[b for b in base if b['d']>=T])
print('positive in both halves:',sum(U(c[1])>0 and U(c[2])>0 for c in ok),'of',len(ok)); print('corr-ish: holdout ROI of the train top 10',[round(100*U(c[2])/max(1,len(c[2])),1) for c in ok[:10]])
if ok:   # how good does the best cell look by luck? results drawn from the market's own chance
    best=U(ok[0][1]); idx={id(z):z for c in ok for z in c[1]}; hit=0; N=1000
    key=lambda z:(z['g'],z['s'],z['side'],z['L'],z['d'],z['min'],z['gap'])
    ks={key(z):z['pm'] for z in idx.values()}
    for _ in range(N):
        r={k:random.random()<p for k,p in ks.items()}; hit+=max(sum((z['pr']-1) if r[key(z)] else -1 for z in c[1]) for c in ok)>=best
    print(f'best train cell {best:+.1f} units; luck alone reaches that in {100*hit/N:.0f}% of 1,000 random seasons')
print('-- all cells by price gate (any edge, both sides, all stats)')
for g in(-9,-.05,-.03,-.02,-.01,0,.01,.02): rep(f'no projection, price >= {g:+.0%}',run(fixed+[lambda z,g=g:z['ev']>=g]))
