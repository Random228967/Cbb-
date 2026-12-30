# SC1 (Dec 30 2026): when should NBA props be priced? python3 research/model_study/scan_times.py [papi_props dir]. Rules in EXPLORATION_LOG SC1.
import json,gzip,glob,sys,math,re,unicodedata,collections,itertools,os,random
D=sys.argv[1] if len(sys.argv)>1 else '/tmp/od/papi_props'
pn=lambda x: re.sub(r'\s+',' ',re.sub(r'\b(jr|sr|ii|iii|iv)\b','',re.sub(r'[^a-z ]','',''.join(c for c in unicodedata.normalize('NFD',x) if not unicodedata.combining(c)).lower()))).strip()
AL={'nic claxton':'nicolas claxton','herb jones':'herbert jones','bub carrington':'carlton carrington'}; cn=lambda x: AL.get(pn(x),pn(x))
fl=lambda n: cn(' '.join(reversed([a.strip() for a in n.split(',',1)]))) if ',' in n else cn(n)
Phi=lambda z:.5*(1+math.erf(z/math.sqrt(2))); K=dict(P=2.2,R=1.3,A=1.4,T=1.3); IX=dict(P=0,R=1,A=2,T=3); MINE=('draftkings','fanduel','fanatics')
def pover(mu,L,k):
    sd=math.sqrt(k*max(mu,.3)+(.15*mu)**2); return (1-Phi((L+.5-mu)/sd),Phi((L-.5-mu)/sd)) if L==int(L) else (1-Phi((L-mu)/sd),Phi((L-mu)/sd))
med=lambda a:(lambda s:(s[len(s)//2] if len(s)%2 else (s[len(s)//2-1]+s[len(s)//2])/2))(sorted(a))
nv=lambda c,j: med([(1/v[j])/(1/v[0]+1/v[1]) for v in c.values()])
names=json.load(open(f'{D}/catalog.json'))['names']; Q=[]; HRS=None; ngames=collections.Counter(); avail=collections.defaultdict(list)
for f in sorted(glob.glob(f'{D}/2*.json.gz')):
    d=os.path.basename(f)[:10]
    if not os.path.exists(f'{D}/fp/{d}.json') or not os.path.exists(f'{D}/box/{d}.json'): continue
    fp={cn(p[0]):p for p in json.load(open(f'{D}/fp/{d}.json'))['p']}; bx={cn(b[2]):b for b in json.load(open(f'{D}/box/{d}.json'))}; g=json.load(gzip.open(f)); H=HRS=g['hrs']; per='A' if d<'2026-08' else 'B' if d<'2026-12' else 'C'; ngames[per]+=1
    tip=int(g['tip'][11:13])+int(g['tip'][14:16])/60; tipet=(tip-5)%24; by=collections.defaultdict(dict)
    for k,v in g['rows'].items():
        pid,s,L,b=k.split('|'); n=names.get(pid)
        if n and b!='pinnacle': by[(fl(n),s)].setdefault(float(L),{})[b]=v
    for (p,s),LN in by.items():
        q=bx.get(p); r=fp.get(p)
        if not q or not q[7] or not r: continue
        x=q[3+IX[s]]
        for i,h in enumerate(H[:-1]):
            o={L:{b:(v[0][i],v[1][i]) for b,v in B.items() if v[0][i] and v[1][i]} for L,B in LN.items()}; o={L:c for L,c in o.items() if c}
            avail[(per,h)].append(bool(o) and max(map(len,o.values()))>=4)
            if not o: continue
            L=max(o,key=lambda l:(len(o[l]),-abs(.5-nv(o[l],0)))); c=o[L]
            if L<3 or len(c)<4 or r[6]<20: continue
            mu=r[2+IX[s]]; po=pover(mu,L,K[s]); j=0 if mu>=L else 1; my=[(c[b][j],b) for b in MINE if b in c]
            if not my: continue
            pr,b=max(my); ev=nv(c,j)*pr-1; gap=abs(mu-L)/max(L,.5)
            if po[j]*pr-1<.35 or gap<.2 or ev<-.03 or not 1.4<=pr<=3.5: continue
            lc={b2:(v[0][-1],v[1][-1]) for b2,v in LN[L].items() if v[0][-1] and v[1][-1]}
            Q.append(dict(per=per,g=g['id'],k=(g['id'],p,s,j),h=h,pr=pr,ev=ev,cv=nv(lc,j)*pr-1 if len(lc)>=2 else None,w=0 if x==L else (pr-1 if (x>L)==(j==0) else -1),et=(tipet-h)%24))
def ci(B):
    G=collections.defaultdict(list); [G[b['g']].append(b) for b in B]; ks=list(G); random.seed(1); o=[]
    for _ in range(400):
        v=[b['cv'] for k in random.choices(ks,k=len(ks)) for b in G[k] if b['cv'] is not None]; o.append(sum(v)/max(1,len(v)))
    o.sort(); return o[20],o[379]
def show(n,B,per):
    c=[b['cv'] for b in B if b['cv'] is not None]
    if len(c)<5: print(f'{n:28s} n={len(B)}'); return
    a,z=ci(B); W=sum(b['w']>0 for b in B); print(f"{n:28s} n={len(B):4d} per game {len(B)/ngames[per]:.2f} | at look {100*sum(b['ev'] for b in B)/len(B):+.1f}% | vs last price {100*sum(c)/len(c):+.1f}% [{100*a:+.1f},{100*z:+.1f}] | {W}-{sum(b['w']<0 for b in B)} {sum(b['w'] for b in B):+.1f}u")
def pick(hs,per):   # first qualifying look of the set, in time order
    o={}
    for b in sorted((b for b in Q if b['per']==per and b['h'] in hs),key=lambda b:-b['h']): o.setdefault(b['k'],b)
    return list(o.values())
if __name__=='__main__':
    print('games',dict(ngames))
    for per,nm in(('A','Jan-Apr 2026'),('B','Oct 20 - Nov 30 (choose)'),('C','Dec 1 on (check)')):
        print('\n==',nm)
        for h in HRS[:-1]: show(f'{h} h before tip, priced {100*sum(avail[(per,h)])/max(1,len(avail[(per,h)])):.0f}%',[b for b in Q if b['per']==per and b['h']==h],per)
    val=lambda B:sum(b['cv'] for b in B if b['cv'] is not None)/max(1,sum(b['cv'] is not None for b in B)); U=lambda B:sum(b['w'] for b in B)
    print('\n== pairs chosen on Oct 20 - Nov 30'); cur=(12,1); R=[]
    for hs in itertools.combinations(HRS[:-1],2): B=pick(hs,'B'); R.append((hs,len(B),val(B),U(B)))
    base=[r for r in R if r[0]==cur][0]; print('current',base)
    ok=sorted([r for r in R if r[2]>=base[2]],key=lambda r:-r[3])[:6]
    for r in ok: print(r)
    for hs in [cur]+[r[0] for r in ok[:3]]: show(f'check {hs}',pick(hs,'C'),'C')
    for hs in [cur]+[r[0] for r in ok[:3]]: show(f'Jan-Apr {hs}',pick(hs,'A'),'A')
