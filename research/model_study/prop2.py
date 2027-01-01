# PROP2 (Jan 1 2027). Rule in EXPLORATION_LOG. Data: odds-data papi_props/espn/. Usage: python3 research/model_study/prop2.py
import gzip,json,glob,math,collections,datetime as dt,numpy as np,sys
from statistics import NormalDist
D='/tmp/od/papi_props/espn/'; CUT=sys.argv[1] if len(sys.argv)>1 else '20261210'
ts=lambda s:dt.datetime.fromisoformat(s.replace('Z','+00:00')); nd=NormalDist()
def am(x):
    if x is None: return None
    x=str(x).strip().replace('+',''); return 100 if x.lower()=='even' else int(float(x))
dec=lambda o:1+o/100 if o>0 else 1+100/-o
imp=lambda o:1/dec(o)
num=lambda x:float(str(x).split('-')[0].split('/')[0] or 0) if str(x) not in('','--','None') else 0.
def box(g,s):   # player id -> {stat: value}
    B=collections.defaultdict(dict)
    for ab,tid,ca in g['box']:
        for nm,keys,A in ca:
            for a in A:
                if a[4] or not a[5]: continue
                v=dict(zip(keys,a[5])); q=B[a[0]]
                if s=='nhl':
                    if 'goals' in v: q.update({'1':num(v['goals'])+num(v['assists']),'2':num(v['assists']),'44':num(v['blockedShots'])})
                    if 'saves' in v: q['45']=num(v['saves'])
                elif s=='nba':
                    if num(v.get('minutes',0))<=0: continue
                    p,r,t,th=num(v['points']),num(v['rebounds']),num(v['assists']),num(v['threePointFieldGoalsMade-threePointFieldGoalsAttempted'])
                    q.update({'1':p,'2':t,'3':r,'4':th,'5':num(v['steals']),'6':num(v['blocks']),'87':p+t,'88':p+r,'89':t+r,'90':p+r+t})
                elif nm=='passing': cp,at=str(v['completions/passingAttempts']).split('/'); q.update({'PC':float(cp),'PA':float(at),'PY':num(v['passingYards']),'PT':num(v['passingTouchdowns']),'PI':num(v['interceptions'])}); 
                elif nm=='rushing': q.update({'RA':num(v['rushingAttempts']),'RY':max(-9,float(v['rushingYards'])),'RL':num(v['longRushing'])})
                elif nm=='receiving': q.update({'C':num(v['receptions']),'CY':float(v['receivingYards']),'CL':num(v['longReception'])})
                elif nm=='defensive': tt,so=num(v['totalTackles']),num(v['soloTackles']); q.update({'TT':tt,'TS':so,'TA':tt-so,'SK':num(v['sacks'])})
    if s=='nfl':
        for q in B.values():
            if 'RY' in q or 'CY' in q: q['RC']=q.get('RY',0)+q.get('CY',0)
            for k in ('RY','RA','CY','C') : q.setdefault(k,0.)
    return B
Tn={s:json.load(open(D+f'types_{s}.json')) for s in('nhl','nba','nfl')}
def nflkey(n):
    n=n.replace(' (incl. overtime)','')
    return {'Total Receiving Yards':'CY','Total Receptions':'C','Longest Reception':'CL','Total Rushing Yards':'RY','Longest Rush':'RL','Total Carries':'RA','Total Rushing Plus Receiving Yards':'RC','Total Tackles Plus Assists':'TT','Total Tackles':'TS','Total Assists':'TA','Total Sacks':'SK','Total Passing Yards':'PY','Total Passing Touchdowns':'PT','Total Passing Attempts':'PA','Total Passing Completions':'PC','Total Passing Interceptions':'PI','Total Interceptions':'PI'}.get(n)
TEAM={'nhl':{'151':'T'},'nba':{'98':'T'}}
rng=np.random.default_rng(1)
def ci(B,k):
    g=collections.defaultdict(list); [g[b[0]].append(b[k]) for b in B if b[k] is not None]
    if len(g)<5: return (None,)*3+(sum(map(len,g.values())),)
    a=np.array([(sum(v),len(v)) for v in g.values()],float); z=a[rng.integers(0,len(a),(1000,len(a)))].sum(1); q=np.percentile(z[:,0]/z[:,1],[5,95]); return a[:,0].sum()/a[:,1].sum(),*q,int(a[:,1].sum())
R=collections.defaultdict(lambda:([],[])); cnt=collections.Counter()
for s in('nhl','nba','nfl'):
    GS=sorted((json.loads(l) for f in glob.glob(D+s+'_*') for l in gzip.open(f,'rt')),key=lambda g:(g['start'],g['id'])); hist=collections.defaultdict(list); sp=collections.defaultdict(lambda:[1e-9,1e-9]); th=collections.defaultdict(list)
    for g in GS:
        if g['st'] not in (2,None): continue
        B=box(g,s); q=collections.defaultdict(list); per=int(g['d']>=CUT); sc={c[2]:float(c[3]) for c in g['c']}
        reg={c[2]:sum(c[4][:3]) for c in g['c']} if s=='nhl' else sc
        for p in g['P']: q[p[0],p[1]].append(p)
        for (t,a),v in q.items():
            if len(v)!=2 or v[0][2]!=v[1][2] or v[0][4]!=v[1][4] or v[0][2] is None: continue
            try: l0=float(v[0][2]); o,u=am(v[0][3]),am(v[1][3])
            except ValueError: continue
            if o is None or u is None: continue
            if s=='nhl' and t=='42': continue
            if s=='nhl' and t in('141','144','147'): i=('141','144','147').index(t); act=sum(c[4][i] for c in g['c'] if len(c[4])>i); key=t
            elif t in TEAM.get(s,{}): act=reg.get(a); key='T'
            else:
                key=nflkey(Tn[s][t]) if s=='nfl' else t
                if not key or a not in B: continue
                act=B[a].get(key)
                if act is None: continue
            if act is None: continue
            io,iu=imp(o),imp(u); m0=io/(io+iu); late=not v[0][6] or ts(max(x[6] for x in v if x[6]))>ts(g['start']); cl=None
            if not late and v[0][4] is not None and v[0][4]==v[0][2]:
                o1,u1=am(v[0][5]),am(v[1][5])
                if o1 and u1: cl=imp(o1)/(imp(o1)+imp(u1))
            nm=f"{s} {Tn[s][t]}"
            def add(rule,side):
                pr=o if side=='O' else u; w=0. if act==l0 else (dec(pr)-1 if (act>l0)==(side=='O') else -1.); c=None if cl is None or l0%1==0 else (cl if side=='O' else 1-cl)*dec(pr)-1
                R[nm,rule][per].append((g['id'],w,c))
            add('Over','O'); add('Under','U')
            if o>=100 or u>=100: add('plus side','O' if o>u else 'U')
            H=hist[a,key] if key not in('141','144','147') else []
            if len(H)>=(4 if s=='nfl' else 8):
                w=[.5**(i/12) for i in range(len(H)-1,-1,-1)]; mu=sum(x*y for x,y in zip(w,H))/sum(w); k=sp[key]; sd=math.sqrt(k[0]/k[1]*max(mu,.3)) if k[1]>50 else math.sqrt(max(mu,.3)*1.3)
                if mu<4: # counts: negative binomial style via variance ratio; Poisson when ratio<=1
                    vr=max(1.0001,k[0]/k[1]) if k[1]>50 else 1.1; r=max(mu,.02)/(vr-1); pz=1/vr; c=0
                    for x in range(int(math.floor(l0))+1): c+=math.exp(math.lgamma(x+r)-math.lgamma(r)-math.lgamma(x+1)+r*math.log(pz)+x*math.log(1-pz))
                    p=1-c
                else: p=1-nd.cdf((l0-mu)/sd)
                p=min(.97,max(.03,p)); f=.35*p+.65*m0; E=[(f*dec(o)-1,'O',o),((1-f)*dec(u)-1,'U',u)]; e=max(E)
                if e[0]>=.03 and abs(e[2])<=190: add('OWN',e[1])
        for a,x in B.items():
            for k,y in x.items():
                H=hist[a,k]
                if len(H)>=8:
                    m=sum(H[-20:])/len(H[-20:]); z=sp[k]; z[0]+=(y-m)**2; z[1]+=max(m,.05)
                H.append(y)
        for c,y in reg.items(): 
            H=hist[c,'T']
            if len(H)>=8: m=sum(H[-20:])/len(H[-20:]); z=sp['T']; z[0]+=(y-m)**2; z[1]+=m
            H.append(y)
f=lambda c:'n/a' if c[0] is None else f'{100*c[0]:+.1f}% [{100*c[1]:+.1f},{100*c[2]:+.1f}] n={c[3]}'
print('looks',len(R)); passed=0
for (nm,rule),(a,b) in sorted(R.items()):
    ra,va=ci(a,1),ci(a,2); rb,vb=ci(b,1),ci(b,2); ok=ra[0] is not None and ra[0]>0 and ra[3]>=100 and (va[0] is None or va[0]>0 or s=='x'); passed+=ok
    if ok or rule=='OWN': print('*' if ok else ' ',f'{nm[:44]:44s} {rule:9s} EARLY res {f(ra)} val {f(va)} || LATER res {f(rb)} val {f(vb)}')
print('passed step 1:',passed)
