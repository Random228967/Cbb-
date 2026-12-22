# S1 (pre-registered Dec 21 2026, EXPLORATION_LOG): season-long backtest of the live BET NOW rule. Usage: season_bt.py <papi_props dir> [from] [to]
import json,gzip,glob,sys,math,re,unicodedata,collections,random,datetime as dt,os
D=sys.argv[1]; A=sys.argv[2] if len(sys.argv)>2 else '2026-10-20'; Z=sys.argv[3] if len(sys.argv)>3 else '2026-12-12'
pn=lambda x: re.sub(r'\s+',' ',re.sub(r'\b(jr|sr|ii|iii|iv)\b','',re.sub(r'[^a-z ]','',''.join(c for c in unicodedata.normalize('NFD',x) if not unicodedata.combining(c)).lower()))).strip()
AL={'nic claxton':'nicolas claxton','herb jones':'herbert jones','bub carrington':'carlton carrington'}; cn=lambda x: AL.get(pn(x),pn(x))
fl=lambda n: cn(' '.join(reversed([a.strip() for a in n.split(',',1)]))) if ',' in n else cn(n)
Phi=lambda z:.5*(1+math.erf(z/math.sqrt(2))); K=dict(P=2.2,R=1.3,A=1.4,T=1.3); IX=dict(P=0,R=1,A=2,T=3); MINE=('draftkings','fanduel','fanatics')
def pover(mu,L,k):
    sd=math.sqrt(k*max(mu,.3)+(.15*mu)**2); return (1-Phi((L+.5-mu)/sd),Phi((L-.5-mu)/sd)) if L==int(L) else (1-Phi((L-mu)/sd),Phi((L-mu)/sd))
med=lambda a:(lambda s:(s[len(s)//2] if len(s)%2 else (s[len(s)//2-1]+s[len(s)//2])/2))(sorted(a))
names=json.load(open(f'{D}/catalog.json'))['names']; games=[]
for f in sorted(glob.glob(f'{D}/2*.json.gz')):
    d=os.path.basename(f)[:10]
    if not(A<=d<=Z) or not os.path.exists(f'{D}/fp/{d}.json') or not os.path.exists(f'{D}/box/{d}.json'): continue
    games.append((d,json.load(gzip.open(f))))
fpc={}; bxc={}
def day(d):
    if d not in fpc:
        fpc[d]={cn(p[0]):p for p in json.load(open(f'{D}/fp/{d}.json'))['p']}; bxc[d]={cn(b[2]):b for b in json.load(open(f'{D}/box/{d}.json'))}
    return fpc[d],bxc[d]
bets=[]; every=[]; cl=[]; nomatch=collections.Counter()
for d,g in games:
    fp,bx=day(d); H=g['hrs']; by=collections.defaultdict(dict)   # (player,stat) -> line -> book -> [overs,unders]
    for k,v in g['rows'].items():
        pid,s,L,b=k.split('|'); n=names.get(pid)
        if not n: nomatch['id']+=1; continue
        by[(fl(n),s)].setdefault(float(L),{})[b]=v
    for (p,s),LN in by.items():
        q=bx.get(p); r=fp.get(p)
        if not q or not q[7]: nomatch['no box/dnp']+=1; continue
        x=q[3+IX[s]]; done=set()
        def at(i):   # books' two-sided prices per line at snapshot i
            o={}
            for L,B in LN.items():
                c={b:(v[0][i],v[1][i]) for b,v in B.items() if v[0][i] and v[1][i]}
                if c: o[L]=c
            return o
        for i,h in enumerate(H):
            if h>10 or h<.5: continue
            o=at(i); us={L:{b:v for b,v in c.items() if b!='pinnacle'} for L,c in o.items()}; us={L:c for L,c in us.items() if c}
            if not us: continue
            L=max(us,key=lambda l:(len(us[l]),-abs(.5-med([(1/v[0])/(1/v[0]+1/v[1]) for v in us[l].values()])))); c=us[L]; m=med([(1/v[0])/(1/v[0]+1/v[1]) for v in c.values()])
            pin=o.get(L,{}).get('pinnacle'); pinp=(1/pin[0])/(1/pin[0]+1/pin[1]) if pin else None
            if r and r[6]>=15:
                mu=r[2+IX[s]]; po=pover(mu,L,K[s])
                for j,side in enumerate(('O','U')):
                    my=[(c[b][j],b) for b in MINE if b in c]
                    if not my: continue
                    pr,b=max(my); pm=m if j==0 else 1-m; gap=(mu-L)/max(L,.5)*(1 if j==0 else -1); e=po[j]*pr-1
                    w=0 if x==L else (pr-1 if (x>L)==(j==0) else -1)
                    z=dict(g=g['id'],d=d,p=p,s=s,L=L,side=side,h=h,pr=pr,b=b,pm=pm,ev=pm*pr-1,e=e,gap=gap,w=w,min=r[6],nb=len(c),pin=None if pinp is None else (pinp if j==0 else 1-pinp),po=po[j])
                    if ('a',side) not in done and j==(0 if mu>=L else 1): done.add(('a',side)); every.append(z)
                    if side not in done and L>=3 and e>=.35 and gap>=.2 and r[6]>=20 and len(c)>=4: done.add(side); bets.append(z)
            for L2,c2 in us.items():   # S1d price-only rule
                for j,side in enumerate(('O','U')):
                    if ('d',side) in done: continue
                    pin2=o.get(L2,{}).get('pinnacle')
                    if not pin2: continue
                    pq=(1/pin2[j])/(1/pin2[0]+1/pin2[1])
                    for b in MINE:
                        if b not in c2: continue
                        ot=[(1/v[j])/(1/v[0]+1/v[1]) for bb,v in c2.items() if bb!=b]
                        if len(ot)>=3 and med(ot)*c2[b][j]>=1.02 and pq*c2[b][j]>=1.02 and c2[b][j]>=1.4:
                            done.add(('d',side)); w=0 if x==L2 else (c2[b][j]-1 if (x>L2)==(j==0) else -1); cl.append(('d',g['id'],w,c2[b][j],b,h,pq,s,d)); break
        i=len(H)-1; o=at(i)   # S1e close judges
        for L,c in o.items():
            u=[v for b,v in c.items() if b!='pinnacle']
            if 'pinnacle' in c and len(u)>=4 and x!=L: v=c['pinnacle']; cl.append(('e',g['id'],x>L,(1/v[0])/(1/v[0]+1/v[1]),med([(1/a[0])/(1/a[0]+1/a[1]) for a in u])))
random.seed(3)
def ci(P):
    g=collections.defaultdict(list); [g[a].append(b) for a,b in P]; K2=list(g); r=[]
    for _ in range(2000): S=[x for _ in K2 for x in g[random.choice(K2)]]; r.append(sum(S)/len(S))
    r.sort(); return r[100],r[1900]
def show(n,B):
    if len(B)<5: print(f'{n:44s} n={len(B)}'); return
    W=sum(b['w']>0 for b in B); Ls=sum(b['w']<0 for b in B); a,z=ci([(b['g'],b['w']) for b in B])
    print(f"{n:44s} n={len(B):5d} {W}-{Ls} ({100*W/max(1,W+Ls):.1f}%) market expected {100*sum(b['pm'] for b in B)/len(B):.1f}% units {sum(b['w'] for b in B):+.1f} ROI {100*sum(b['w'] for b in B)/len(B):+.1f}% 90% [{100*a:+.1f},{100*z:+.1f}] price {100*sum(b['ev'] for b in B)/len(B):+.1f}%")
if __name__=='__main__':
    print(len(games),'games',games and (games[0][0],games[-1][0]),'unmatched',dict(nomatch))
    show('S1a BET NOW rule (PRIMARY)',bets)
    for t in(-.02,-.05,-.07): show(f'S1b price within {-t:.0%}',[b for b in bets if b['ev']>=t])
    for n,f in(('  Overs',lambda b:b['side']=='O'),('  Unders',lambda b:b['side']=='U'),*[(f'  {s}',lambda b,s=s:b['s']==s) for s in'PRAT'],('  Oct 20-Nov 14',lambda b:b['d']<'2026-11-15'),('  Nov 15 on',lambda b:b['d']>='2026-11-15')): show(n,[b for b in bets if f(b)])
    for a,z in((0,.1),(.1,.2),(.2,.35),(.35,.6),(.6,9)): show(f'all props, model edge {a:.0%}-{z:.0%}',[b for b in every if a<=b['e']<z and b['L']>=3 and b['min']>=20 and b['nb']>=4])
    E=[b for b in every if b['w']!=0]; Lg=lambda p:math.log(min(max(p,.01),.99)/(1-min(max(p,.01),.99)))
    def ll(w,E=E): return sum(-math.log(max(1e-6,q if b['w']>0 else 1-q)) for b in E for q in[1/(1+math.exp(-(Lg(b['pm'])+w*(Lg(b['po'])-Lg(b['pm'])))))])/len(E)
    ws=[w/50 for w in range(-10,51)]; bw=min(ws,key=ll); print(f'S1c blend weight on the projection {bw:+.2f} (0 = projection adds nothing), log loss market {ll(0):.4f} best {ll(bw):.4f} model alone {ll(1):.4f}, n={len(E)}')
    dd=[c for c in cl if c[0]=='d']
    if len(dd)>5: a,z=ci([(c[1],c[2]) for c in dd]); print(f"S1d price-only rule n={len(dd)} {sum(c[2]>0 for c in dd)}-{sum(c[2]<0 for c in dd)} units {sum(c[2] for c in dd):+.1f} ROI {100*sum(c[2] for c in dd)/len(dd):+.1f}% [{100*a:+.1f},{100*z:+.1f}] Pinnacle EV {100*sum(c[6]*c[3]-1 for c in dd)/len(dd):+.1f}%",collections.Counter(c[4] for c in dd))
    ee=[c for c in cl if c[0]=='e']
    if ee: f=lambda i:sum(-math.log(max(1e-6,c[i] if c[2] else 1-c[i])) for c in ee)/len(ee); a,z=ci([(c[1],-math.log(max(1e-6,c[3] if c[2] else 1-c[3]))+math.log(max(1e-6,c[4] if c[2] else 1-c[4]))) for c in ee]); print(f'S1e close log loss Pinnacle {f(3):.4f} US median {f(4):.4f} n={len(ee)} diff 90% [{a:+.4f},{z:+.4f}] (negative = Pinnacle sharper)')
