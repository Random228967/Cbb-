# SOG2 (Jan 1 2027): can the opening NHL shots price really be had? Rule in EXPLORATION_LOG. Usage: sog2_times.py <folder with feat.csv.gz>
import sys,gzip,json,glob,csv,math,collections,datetime as dt,zoneinfo,numpy as np
sys.path.insert(0,'auto'); import nhl_sog as n
Z=zoneinfo.ZoneInfo('America/New_York'); D='/tmp/od/papi_props/nhl/'; C=json.load(open(D+'catalog.json'))
T=n.TEAM; T={n.fold(k):v for k,v in T.items()}; T.update({'st louis blues':'STL','utah hockey club':'UTA','utah mammoth':'UTA','montreal canadiens':'MTL'})
MU=collections.defaultdict(list)
for r in csv.DictReader(gzip.open(sys.argv[1]+'/feat.csv.gz','rt')): MU[r['d'],r['t']].append(r)
MK={k:(v[2],{str(o[0]):o[1] for o in v[3]}) for k,v in C['mk'].items() if v[0]=='playertotals-shotsongoal'}
H=['first',7,9,11,13,15,17]; B=collections.defaultdict(list); first=collections.defaultdict(list); hold=collections.defaultdict(list); X=collections.Counter(); miss=collections.Counter(); ng=0
def fl(s):
    s=str(s); return n.fold(' '.join(reversed([x.strip() for x in s.split(',')])) if ',' in s else s)
def at(L,t):
    v=0
    for a,p in L:
        if a>t: break
        v=p
    return v
am=lambda d:round((d-1)*100) if d>=2 else -round(100/(d-1))
def pick(mu,line,o,u):
    o,u=am(o),am(u); m=n.shin(o,u); mod=n.p_over(mu,line)
    if abs(mod-m)>.18: return None
    f=1/(1+math.exp(-(n.lgt(m)+.5*(n.lgt(mod)-n.lgt(m))))); e=max((f*n.dec(o)-1,'O',o),((1-f)*n.dec(u)-1,'U',u)); return e if e[0]>=.02 and abs(e[2])<=190 else None
def inv(p,line):
    lo,hi=.05,12
    for _ in range(40):
        m=(lo+hi)/2; lo,hi=(m,hi) if n.p_over(m,line)<p else (lo,m)
    return m
for f in sorted(glob.glob(D+'2026-*')):
    g=json.load(gzip.open(f)); st=int(dt.datetime.fromisoformat(g['start'].replace('Z','+00:00')).timestamp()); day=dt.datetime.fromtimestamp(st,Z).strftime('%Y-%m-%d'); tm=[T.get(n.fold(g['a'])),T.get(n.fold(g['b']))]
    pl=[x for t in tm for x in MU.get((day,t),[])]
    if not pl: miss['game '+str(tm if None in tm else 'no stats')]+=1; continue
    ng+=1; Q=collections.defaultdict(dict)
    for b,mid,oid,pid,L in g['rows']:
        if mid in MK and oid in MK[mid][1]: Q[b,pid,float(MK[mid][0])][MK[mid][1][oid][0]]=[x for x in L if x[0]<st]
    Q={k:v for k,v in Q.items() if v.get('O') and v.get('U') and k[2]%1==.5}; P={}
    for pid in {k[1] for k in Q}:
        nm=fl(C['names'].get(pid,'')); x=[p for p in pl if fl(p['name'])==nm] or [p for p in pl if nm and fl(p['name']).split(' ',1)[-1]==nm.split(' ',1)[-1] and fl(p['name'])[0]==nm[0]]
        if len(x)==1: P[pid]=x[0]
        else: miss['name']+=1
    for b in {k[0] for k in Q}: 
        t=min(L[0][0] for k,v in Q.items() if k[0]==b for L in v.values()); first[b].append(((st-t)/3600,dt.datetime.fromtimestamp(t,Z)))
    def board(b,pid,t):   # lines up at that moment
        return {k[2]:(at(v['O'],t),at(v['U'],t)) for k,v in Q.items() if k[0]==b and k[1]==pid and at(v['O'],t)>1.01 and at(v['U'],t)>1.01}
    for (b,pid) in {k[:2] for k in Q}:
        if pid not in P: continue
        x=P[pid]; mu=float(x['mu']); s=float(x['shots'])
        t0=min(max(v['O'][0][0],v['U'][0][0]) for k,v in Q.items() if k[:2]==(b,pid))
        c=board(b,pid,st-60); tc=None
        if c: l=min(c,key=lambda l:abs(1/c[l][0]-1/c[l][1])); tc=(l,n.shin(am(c[l][0]),am(c[l][1])))
        for h in H:
            t=t0 if h=='first' else int(dt.datetime.fromisoformat(f'{day}T{h:02d}:00:00').replace(tzinfo=Z).timestamp())
            if t>=st-120: continue
            bo=board(b,pid,t)
            if not bo: continue
            X[b,h]+=1; l=min(bo,key=lambda l:abs(1/bo[l][0]-1/bo[l][1])); e=pick(mu,l,*bo[l])   # the main line only
            if not e: continue
            w=(s>l)==(e[1]=='O'); cv=None
            if tc: p=tc[1] if tc[0]==l else n.p_over(inv(tc[1],tc[0]),l); cv=(p if e[1]=='O' else 1-p)*n.dec(e[2])-1
            B[b,h].append((f,w,n.dec(e[2])-1 if w else -1,cv,day,e[1]))
            q=Q[b,pid,l][e[1]]; p0=at(q,t); g1=next((a for a,p in q if a>t and p<p0-1e-9),None); hold[b,h].append(((g1 or st)-t)/60)
            if b=='draftkings' and h in(7,9):
                for o in('fanduel','fanatics'):
                    y=board(o,pid,t); z=y.get(l); X['same',o,h,'no line' if not z else 'same or better' if z[0 if e[1]=='O' else 1]>=p0-1e-9 else 'worse']+=1
rng=np.random.default_rng(1)
def ci(V,i):
    g=collections.defaultdict(list);[g[v[0]].append(v[i]) for v in V if v[i] is not None]
    if len(g)<5: return 'n/a'
    a=np.array([(sum(v),len(v)) for v in g.values()],float); z=a[rng.integers(0,len(a),(2000,len(a)))].sum(1); q=np.percentile(z[:,0]/z[:,1],[5,95]); return f'{100*a[:,0].sum()/a[:,1].sum():+.1f}% [{100*q[0]:+.1f},{100*q[1]:+.1f}] n={int(a[:,1].sum())}'
if __name__=='__main__':
    print('games used',ng,dict(miss))
    for b,v in first.items(): h=sorted(x[0] for x in v); c=collections.Counter(x[1].hour for x in v); print('T1',b,len(v),'games | first price, hours before start: quartiles',[round(h[int(len(h)*q)],1) for q in(.1,.25,.5,.75,.9)],'| ET hour',c.most_common(6))
    for b in('draftkings','fanduel','fanatics'):
        for h in H:
            V=B[b,h]
            if V: w=sum(v[1] for v in V); hh=sorted(hold[b,h]); print(f'T2 {b:10s} {h!s:5s} prices {X[b,h]:5d} bets {len(V):4d} {w}-{len(V)-w} {100*w/len(V):.1f}% | result {ci(V,2)} | value {ci(V,3)} | minutes until worse: quarter {hh[len(hh)//4]:.0f} half {hh[len(hh)//2]:.0f} | unders {sum(v[5]=="U" for v in V)}')
    for h in H:
        V=[v for v in B['draftkings',h] if v[4]>='2026-12-15']
        if V: w=sum(v[1] for v in V); print('later only draftkings',h,f'{w}-{len(V)-w}',ci(V,2),'| value',ci(V,3))
    print({k:v for k,v in X.items() if k[0]=='same'})
