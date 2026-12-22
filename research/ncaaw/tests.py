import sys; sys.path.insert(0,'/tmp/w')
from m import *; import runpy,os,contextlib,io,re
best=[]
for p in itertools.product((.35,.45,.55),(.05,.065,.08,.1),(.85,.9,.95,1.0),(40,60,100),(2.5,3,3.5)):
    o,_=run(p,(2024,2025)); x=[abs(m-pr) for y,g,pr,m,n in o if y==2025]; best.append((sum(x)/len(x),p))
best.sort(); P=best[0][1]; json.dump(P,open('p.json','w')); print('params',P,round(best[0][0],3))
O,R=run(P); random.seed(6)
Q=[]
for y,g,pr,m,n in O:
    if g[9] is None or g[10] is None or abs(g[9]-g[10])>12 or g[9]==0: continue
    op,cl=g[9],g[10]; e=pr+op                      # >0 model likes home at the open
    s=1 if e>0 else -1; Q.append(dict(y=y,d=g[1],g=g,e=abs(e),fav=(op<0)==(s>0),c=s*(m+op),cc=s*(m+cl),mv=s*(op-cl),L=abs(op),fc=(m+op)*(1 if op<0 else -1),fmv=(op-cl)*(1 if op<0 else -1),n=n,pr=pr,m=m))
def sh(l,X,k='c',mk='mv'):
    W=[x[k]>0 for x in X if x[k]!=0]; n=len(W)
    if n<20: print(f'  {l:34} n={n} too few'); return
    p=sum(W)/n; e=1.645*(p*(1-p)/n)**.5; mv=[x[mk] for x in X]; print(f"  {l:34} {sum(W)}-{n-sum(W)} {100*p:.1f}% [{100*(p-e):.1f},{100*(p+e):.1f}] line moved our way {sum(mv)/len(mv):+.2f} pts ({sum(v>0 for v in mv)} for/{sum(v<0 for v in mv)} against) fav side {100*sum(x['fav'] for x in X)/len(X):.0f}%")
for T in(3,5,7):
    print('EDGE >=',T)
    for y in(2024,2025,2026,2027): 
        X=[q for q in Q if q['y']==y and q['e']>=T]; sh({2024:'2023-24 (tuning)',2025:'2024-25 (tuning)',2026:'2025-26 CHECK',2027:'2026-27 HOLDOUT'}[y],X)
    X=[q for q in Q if q['y']>=2026 and q['e']>=T]; sh('pooled check+holdout',X); sh('  same games, blind favorite',X,'fc','fmv'); sh('  model on FAVORITE',[x for x in X if x['fav']]); sh('  model on UNDERDOG',[x for x in X if not x['fav']])
F=[q for q in Q if q['y']>=2026 and q['L']>=15]; print('15+ favorites, 2025-26 on'); 
for l,f in(('model likes favorite 3+',lambda q:q['fav'] and q['e']>=3),('model within 3',lambda q:q['e']<3),('model likes underdog 3+',lambda q:not q['fav'] and q['e']>=3)):
    sh(l,[q for q in F if f(q)],'fc','fmv')
    for y in(2026,2027): sh(f'   {y}',[q for q in F if f(q) and q['y']==y],'fc','fmv')
# T1
os.chdir('/home/claude/cbb-')
with contextlib.redirect_stdout(io.StringIO()): B=runpy.run_path('research/model_study/real_money_match.py',run_name='r')['B']
nm=lambda s:set(re.sub(r'\[w\]|#\d+','',s.lower()).replace('state','st').split()); ag=[]
for b in B:
    if b['sport']!='NCAAW' or b['type']!='Spreads' or b['result'] not in 'WL': continue
    x=re.match(r'(.+?) \[W\] ([+-][\d.]+)$',b['selection'])
    if not x: continue
    t,L=nm(x[1]),float(x[2])
    for y,g,pr,m,n in O:
        if y!=2027 or abs(int(g[1])-int(b['date'].replace('-','')))>1: continue
        for sd,i,j in((1,2,3),(-1,3,2)):
            if nm(N[str(g[i])])==t and ('@' not in b['matchup'] or nm(b['matchup'].replace('@',' '))&nm(N[str(g[j])])):
                ag.append((g[0],b['selection'],round(sd*pr+L,1),L<0,b['result'],b['date']))
u={a[0]:a for a in ag}.values(); print('\nT1 his games',len(u),'model takes his side at HIS number',sum(a[2]>0 for a in u),'by 3+',sum(a[2]>=3 for a in u),'avg edge',round(sum(a[2] for a in u)/len(u),2))
b=[q for q in Q if q['y']==2027]; bf=[(q['e'] if q['fav'] else -q['e']) for q in b]; print('base: all lined 2026-27 favorites at the open: model likes favorite',round(100*sum(x>0 for x in bf)/len(bf)),'% ; 15+',round(100*sum((q['e'] if q['fav'] else -q['e'])>0 for q in b if q['L']>=15)/sum(q['L']>=15 for q in b)),'%')
for a in sorted(u,key=lambda a:-a[2]): print('  ',a[1:])
