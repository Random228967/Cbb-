# NBL1 (rules in EXPLORATION_LOG.md, written before data was seen). Usage: nbl_model.py <nbl.xlsx>. Data is personal-use only: never commit it.
import sys,openpyxl,itertools,random,collections
rows=list(openpyxl.load_workbook(sys.argv[1],read_only=True,data_only=True)['Data'].iter_rows(values_only=True))
H=rows[1]; G=[dict(zip(H,r)) for r in rows[2:] if r[0] and r[3] is not None]
G.sort(key=lambda g:g['Date'])
for g in G: d=g['Date']; g['s']=d.year if d.month>=7 else d.year-1
def run(carry,k,cap,hfa):   # margin ratings
    R=collections.defaultdict(float); s=None; out=[]
    for day,gs in itertools.groupby(G,key=lambda g:g['Date']):
        gs=list(gs)
        if gs[0]['s']!=s:
            s=gs[0]['s']
            for t in R: R[t]*=carry
        for g in gs: out.append((g,R[g['Home Team']]-R[g['Away Team']]+hfa))
        for g,p in out[-len(gs):]:
            e=max(-cap,min(cap,g['Home Score']-g['Away Score']))-p; R[g['Home Team']]+=k*e; R[g['Away Team']]-=k*e
    return out
def runT(carry,k,cap,base):  # totals ratings: each team's scoring-environment
    R=collections.defaultdict(float); s=None; out=[]; lg=170.0
    for day,gs in itertools.groupby(G,key=lambda g:g['Date']):
        gs=list(gs)
        if gs[0]['s']!=s:
            s=gs[0]['s']
            for t in R: R[t]*=carry
        for g in gs: out.append((g,lg+R[g['Home Team']]+R[g['Away Team']]))
        for g,p in out[-len(gs):]:
            tot=g['Home Score']+g['Away Score']; e=max(-cap,min(cap,tot-p)); R[g['Home Team']]+=k*e; R[g['Away Team']]+=k*e; lg+=base*(tot-p)
    return out
def mae(o,act): v=[abs(act(g)-p) for g,p in o if 2011<=g['s']<=2022]; return sum(v)/len(v)
M=lambda g:g['Home Score']-g['Away Score']; T=lambda g:g['Home Score']+g['Away Score']
pm=min(itertools.product((.2,.4,.6,.8,1),(.02,.04,.06,.08,.12),(15,20,30,60),(1,2,3,4,5)),key=lambda p:mae(run(*p),M))
pt=min(itertools.product((0,.3,.6,.9),(.01,.02,.04,.07),(20,30,60),(.005,.01,.02,.05)),key=lambda p:mae(runT(*p),T))
print('params margin',pm,'total',pt)
random.seed(5)
def ci(B):
    d=collections.defaultdict(list)
    for b in B:
        if b['w']!=0: d[b['d']].append(b['w']>0)
    K=list(d); r=[]
    for _ in range(3000): S=[x for _ in K for x in d[random.choice(K)]]; r.append(sum(S)/len(S))
    r.sort(); return 100*r[150],100*r[2850]
def show(n,B):
    W=sum(b['w']>0 for b in B); L=sum(b['w']<0 for b in B)
    if W+L<15: print(f'{n:26s} {W}-{L}'); return
    a,c=ci(B); mv=[b['mv'] for b in B if b['mv'] is not None]
    print(f"{n:26s} {W}-{L} {100*W/(W+L):.1f}% [{a:.1f},{c:.1f}] ROI {100*sum((b['pr']-1) if b['w']>0 else -1 if b['w']<0 else 0 for b in B)/len(B):+.1f} move {sum(mv)/len(mv):+.2f} ({sum(x>0 for x in mv)} for/{sum(x<0 for x in mv)} against) close {100*sum(b['wc']>0 for b in B if b['wc'])/max(1,sum(1 for b in B if b['wc'])):.1f}%")
def bets(out,totals,th,worse=0,fav=False):
    B=[]
    for g,p in out:
        if g['s']<2023: continue
        op=g['Total Score Open' if totals else 'Home Line Open']; cl=g['Total Score Close' if totals else 'Home Line Close']
        if op is None: continue
        diff=(p-op) if totals else (p+op)
        if abs(diff)<th: continue
        sg=1 if diff>0 else -1
        if fav: 
            if op==0: continue
            sg=1 if op<0 else -1
        act=T(g) if totals else M(g)
        res=lambda line: sg*((act-line) if totals else (act+line))
        key=('Total Score Over Open' if sg>0 else 'Total Score Under Open') if totals else ('Home Line Odds Open' if sg>0 else 'Away Line Odds Open')
        bad=cl is None or abs(cl-op)>12
        mv=None if bad else sg*((cl-op) if totals else (op-cl))
        r=res(op)-worse; rc=None if bad else res(cl)
        B.append(dict(s=g['s'],d=g['Date'],w=(r>0)-(r<0),wc=None if rc is None else (rc>0)-(rc<0),mv=mv,pr=g[key] or 1.9,sg=sg))
    return B
for tot,out in((False,run(*pm)),(True,runT(*pt))):
    print('=== TOTALS' if tot else '=== SPREADS')
    ev=[(g,p) for g,p in out if g['s']>=2023 and g['Total Score Open' if tot else 'Home Line Open'] is not None]
    A=T if tot else M
    for n,f in(('open',lambda g:g['Total Score Open'] if tot else -g['Home Line Open']),('close',lambda g:g['Total Score Close'] if tot else -g['Home Line Close'])):
        v=[abs(A(g)-f(g)) for g,p in ev if g['Home Line Close'] is not None and g['Total Score Close'] is not None]; print(' avg miss',n,round(sum(v)/len(v),2))
    print(' avg miss model',round(sum(abs(A(g)-p) for g,p in ev)/len(ev),2),'games',len(ev))
    for th in(3,5,7):
        B=bets(out,tot,th); show(f'edge {th}+ all 2023-26',B)
        if th==3:
            for s in(2023,2024,2025,2026): show(f'   season {s}-{(s+1)%100}',[b for b in B if b['s']==s])
            show('   1 pt worse',bets(out,tot,3,1)); 
            if not tot: show('   blind favorite',bets(out,tot,3,0,True))
            show('   over/home',[b for b in B if b['sg']>0]); show('   under/away',[b for b in B if b['sg']<0])
print('=== KILL CHECKS (totals)')
def blind(sign,pool):
    B=[]
    for g in pool:
        op=g['Total Score Open']; cl=g['Total Score Close']
        if g['s']<2023 or op is None or cl is None or abs(cl-op)>12: continue
        r=sign*(T(g)-op); rc=sign*(T(g)-cl)
        B.append(dict(s=g['s'],d=g['Date'],w=(r>0)-(r<0),wc=(rc>0)-(rc<0),mv=sign*(cl-op),pr=g['Total Score Over Open' if sign>0 else 'Total Score Under Open'] or 1.9))
    return B
show('blind over, every game',blind(1,G))
for s in(2023,2024,2025,2026): show(f'   blind over {s}',[b for b in blind(1,G) if b['s']==s])
show('blind under, every game',blind(-1,G))
show('bet the way line moved, late',[dict(b) for b in blind(1,G) if b['mv']>0])
for s in(2023,2024,2025,2026):
    x=[g for g in G if g['s']==s and g['Total Score Open'] and g['Total Score Close']]
    print(s,'mean open',round(sum(g['Total Score Open'] for g in x)/len(x),1),'close',round(sum(g['Total Score Close'] for g in x)/len(x),1),'actual',round(sum(map(T,x))/len(x),1),'mean |move|',round(sum(abs(g['Total Score Close']-g['Total Score Open']) for g in x)/len(x),2))
