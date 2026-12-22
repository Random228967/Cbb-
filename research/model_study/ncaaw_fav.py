import json,re,random,collections,runpy
random.seed(4)
R=[]
for l in open('/home/claude/cbb-/research/data/ncaaw_open_close_2024_26.txt'):
    m=re.search(r'RR(20\d\d)(\[.*\])',l)
    if m: R+=[[int(m[1])]+r for r in json.loads(m[2])]
print(len(R),collections.Counter(r[-1] for r in R),'open',sum(r[9] is not None for r in R),'close',sum(r[10] is not None for r in R))
# r: s,d,h,a,hs,as,hr,ar,n,op,cl,sp
G=[]
for s,d,h,a,hs,as_,hr,ar,n,op,cl,sp,pr in R:
    for nm,L in(('open',op),('close',cl if cl is not None else sp)):
        if L is None or L==0: continue
        fav='h' if L<0 else 'a'; m=(hs-as_) if fav=='h' else as_-hs; c=m-abs(L)
        G.append(dict(s=s,d=d,k=nm,L=abs(L),c=c,rk=(hr if fav=='h' else ar)<=25,h=h,a=a,fav=h if fav=='h' else a))
def sh(l,X):
    W=[x['c']>0 for x in X if x['c']!=0]; n=len(W)
    if n<20: print(f'  {l:28} n={n} too few'); return
    p=sum(W)/n; e=1.645*(p*(1-p)/n)**.5; print(f"  {l:28} n={n} {sum(W)}-{n-sum(W)} {100*p:.1f}% [{100*(p-e):.1f},{100*(p+e):.1f}] avg margin vs line {sum(x['c'] for x in X)/len(X):+.1f}")
for k in('open','close'):
    X=[g for g in G if g['k']==k]; print(k)
    sh('all favorites',X)
    for lo,hi in((.5,7),(7,15),(15,30),(30,99)): sh(f'fav {lo}-{hi}',[x for x in X if lo<=x['L']<hi])
    sh('PRIMARY fav 15+',[x for x in X if x['L']>=15]); 
    for s in(2024,2025,2026): sh(f'  15+ {s}',[x for x in X if x['L']>=15 and x['s']==s])
    sh('ranked fav',[x for x in X if x['rk']]); sh('ranked fav 15+',[x for x in X if x['rk'] and x['L']>=15])
import os; os.chdir('/home/claude/cbb-'); g=runpy.run_path('research/model_study/real_money_match.py',run_name='r'); B=g['B']
nm=lambda s:set(re.sub(r'\[w\]|#\d+','',s.lower()).replace('state','st').split())
op={}; clv=[]; mine=set(); un=[]
for b in B:
    if b['sport']!='NCAAW' or b['type']!='Spreads' or b['result'] not in 'WL': continue
    m=re.match(r'(.+?) \[W\] ([+-][\d.]+)$',b['selection'])
    if not m: un.append(b['selection']); continue
    t,L=nm(m[1]),float(m[2]); hit=None
    for r in R:
        if r[0]!=2026 or abs(int(r[1])-int(b['date'].replace('-','')))>1: continue
        for side,name in(('h',r[2]),('a',r[3])):
            opp=r[3] if side=='h' else r[2]
            if nm(name)==t and ((nm(b['matchup'].replace('@',' '))&nm(opp)) or '@' not in b['matchup']):
                c=r[10] if r[10] is not None else r[11]; o=r[9]
                if c is not None: hit=(L-(c if side=='h' else -c), None if o is None else L-(o if side=='h' else -o),r[1],r[2])
    if not hit: un.append((b['date'],b['selection'])); continue
    mine.add((hit[2],hit[3])); clv.append((hit[0],hit[1],b['result'],b['date'],b['selection']))
n=len(clv); v=[c[0] for c in clv]; mean=sum(v)/n; sd=(sum((x-mean)**2 for x in v)/(n-1))**.5
print('YOUR spreads matched',n,f'better(+)/worse(-) than close {mean:+.2f} pts ±{1.645*sd/n**.5:.2f}','better',sum(x>0 for x in v),'same',sum(x==0 for x in v),'worse',sum(x<0 for x in v),'W-L',sum(c[2]=='W' for c in clv),sum(c[2]=='L' for c in clv)); print('unmatched',un)
for c in clv: print('  ',c)
X=[x for x in G if x['k']=='open' and x['L']>=15 and (x['d'],x['h']) not in mine]; sh('15+ open, without your games',X)
X=[x for x in G if x['k']=='close' and x['L']>=15 and (x['d'],x['h']) not in mine]; sh('15+ close, without your games',X)
print('\n==== CHECKS')
import statistics as st
def mv(X,l):
    if len(X)<15: return
    m=[x[0] for x in X]; print(f"  {l:36} n={len(X)} avg move toward favorite {st.mean(m):+.2f} | toward {sum(v>0 for v in m)} same {sum(v==0 for v in m)} against {sum(v<0 for v in m)}")
M=[]
for s,d,h,a,hs,as_,hr,ar,n,o,c,sp,pr in R:
    if not o or c is None: continue
    f=1 if o<0 else -1; margin=(hs-as_)*f; M.append(((o-c)*f,abs(o),margin-abs(o)>0,s,(hr if f==1 else ar)<=25,(d,h),margin))
print('In-game contamination test: if the close were live odds, favorites that failed would show moves AWAY from them')
for lo,hi in((.5,15),(15,30),(30,99)):
    for cov in(True,False): mv([m for m in M if lo<=m[1]<hi and m[2]==cov],f'open {lo}-{hi} '+('covered' if cov else 'did not cover'))
print('biggest |move|',sorted((abs(m[0]) for m in M),reverse=True)[:12])
for s in(2024,2025,2026):
    for lo,hi in((.5,15),(15,30),(30,99)): mv([m for m in M if m[3]==s and lo<=m[1]<hi],f'{s} open {lo}-{hi}')
mv([m for m in M if m[5] not in mine and m[3]==2026 and m[1]>=15],'2026 15+ not your games')
for s in(2024,2025,2026): sh(f'open 30+ {s}',[x for x in G if x['k']=='open' and x['L']>=30 and x['s']==s])
# same-game check: his number vs open/close range
print('his number between open and close (or equal) :',sum((c[1] is not None and c[0]>=0 and c[1]<=0) for c in clv),'of',len(clv))
# results at his number vs at the close for the same bets
res=[]
for b in B:
    pass
# last season Nov vs Dec
for s in(2024,2025,2026):
    for mo in('11','12'): sh(f'15+ open {s}-{mo}',[x for x in G if x['k']=='open' and x['L']>=15 and x['s']==s and x['d'][4:6]==mo])
# value of 1 point in this spread range: density of margin around close
Z=[m[6]-(m[1]+m[0]) for m in M if m[1]>=15]; print('share landing within +-1.5 of close per point',round(sum(abs(z)<=1.5 for z in Z)/len(Z)/3,4),'sd',round(st.pstdev(Z),1))
