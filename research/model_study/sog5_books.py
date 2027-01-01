# SOG5 (Jan 1 2027): the early shots edge at other books. Rule in EXPLORATION_LOG. Usage: sog5_books.py <folder with feat.csv.gz>
import sys,os; src=open('research/model_study/sog2_times.py').read().split("H=['first'")[0]; exec(src)
exec("def fl(s):"+open('research/model_study/sog2_times.py').read().split("def fl(s):")[1].split("for f in sorted(glob")[0].replace("e[0]>=.02","e[0]>=ED")); ED=.02
D2='/tmp/od/papi_props/nhl2/'; C2=json.load(open(D2+'catalog.json')); FD={k for k,v in C['mk'].items() if v[0]=='players-shotsongoal' and v[1]=='fulltime+overtime'}; ON={str(o[0]):o[1] for k in FD for o in C['mk'][k][3]}
H=['first','first 7+',7,9,11,13]; B=collections.defaultdict(list); first=collections.defaultdict(list); ng=0
for f in sorted(glob.glob(D+'2026-*')):
    f2=D2+os.path.basename(f)
    g=json.load(gzip.open(f)); rows=g['rows']+(json.load(gzip.open(f2))['rows'] if os.path.exists(f2) else [])
    st=int(dt.datetime.fromisoformat(g['start'].replace('Z','+00:00')).timestamp()); day=dt.datetime.fromtimestamp(st,Z).strftime('%Y-%m-%d'); pl=[x for t in (T.get(n.fold(g['a'])),T.get(n.fold(g['b']))) for x in MU.get((day,t),[])]
    if not pl or not os.path.exists(f2): continue
    ng+=1; Q=collections.defaultdict(dict); F=collections.defaultdict(dict)
    for b,mid,oid,pid,L in rows:
        L=[x for x in L if x[0]<st]
        if not L: continue
        if mid in MK and oid in MK[mid][1]: Q[b,pid,float(MK[mid][0])][MK[mid][1][oid][0]]=L
        elif b=='fanduel' and mid in FD and ON.get(oid,'')[:1].isdigit(): F[pid][int(ON[oid].split('+')[0])-.5]=L
    Q={k:v for k,v in Q.items() if v.get('O') and v.get('U') and k[2]%1==.5}; P={}
    for pid in {k[1] for k in Q}|set(F):
        nm=fl(C['names'].get(pid,C2['names'].get(pid,''))); x=[p for p in pl if fl(p['name'])==nm] or [p for p in pl if nm and fl(p['name']).split(' ',1)[-1]==nm.split(' ',1)[-1] and fl(p['name'])[0]==nm[0]]
        if len(x)==1: P[pid]=x[0]
    def main(b,pid,t):
        c={k[2]:(at(v['O'],t),at(v['U'],t)) for k,v in Q.items() if k[0]==b and k[1]==pid}; c={l:v for l,v in c.items() if min(v)>1.01}
        if not c: return None
        l=min(c,key=lambda l:abs(1/c[l][0]-1/c[l][1])); return l,*c[l]
    fair=lambda m:(m[0],n.shin(am(m[1]),am(m[2])))
    for b in {k[0] for k in Q}: q=min(max(v['O'][0][0],v['U'][0][0]) for k,v in Q.items() if k[0]==b); first[b].append(dt.datetime.fromtimestamp(q,Z).hour)
    if F: first['fanduel N+'].append(dt.datetime.fromtimestamp(min(next((x[0] for x in L if x[1]>1),st) for q in F.values() for L in q.values()),Z).hour)
    for b,pid in {k[:2] for k in Q}|{('fanduel N+',p) for p in F}:
        if pid not in P: continue
        mu,s=float(P[pid]['mu']),float(P[pid]['shots']); c=main('draftkings',pid,st-60); tc=fair(c) if c else None
        t0=min(next((x[0] for x in L if x[1]>1),st) for L in F[pid].values()) if b=='fanduel N+' else min(max(v['O'][0][0],v['U'][0][0]) for k,v in Q.items() if k[:2]==(b,pid))
        d0=dt.datetime.fromtimestamp(t0,Z)
        for h in H:
            if h=='first 7+' and (d0.hour<7 or d0.strftime('%Y-%m-%d')!=day): continue
            t=t0 if isinstance(h,str) else int(dt.datetime.fromisoformat(f'{day}T{h:02d}:00:00').replace(tzinfo=Z).timestamp())
            if t>=st-120: continue
            if b=='fanduel N+':
                m=main('draftkings',pid,t)
                if not m: continue
                r=inv(fair(m)[1],m[0]); E=[]
                for l,L in F[pid].items():
                    p=at(L,t)
                    if p<=1.01: continue
                    k,mod=n.p_over(r,l),n.p_over(mu,l)
                    if abs(mod-k)<=.18 and abs(am(p))<=190: E.append((p/(1+math.exp(-(n.lgt(k)+.5*(n.lgt(mod)-n.lgt(k)))))-1,'O',am(p),l))
                e=max(E,default=None)
                if not e or e[0]<.02: continue
                l=e[3]
            else:
                m=main(b,pid,t)
                e=m and pick(mu,*m)
                if not e: continue
                l=m[0]
            w=(s>l)==(e[1]=='O'); cv=None
            if tc: p=tc[1] if tc[0]==l else n.p_over(inv(tc[1],tc[0]),l); cv=(p if e[1]=='O' else 1-p)*n.dec(e[2])-1
            for ed in(.02,.04):
                if e[0]>=ed: B[b,h,ed].append((day,w,n.dec(e[2])-1 if w else -1,cv))
rng=np.random.default_rng(1)
def ci(V,i):
    g=collections.defaultdict(list);[g[v[0]].append(v[i]) for v in V if v[i] is not None]
    if len(g)<5: return 'n/a'
    a=np.array([(sum(v),len(v)) for v in g.values()],float); z=a[rng.integers(0,len(a),(2000,len(a)))].sum(1); q=np.percentile(z[:,0]/z[:,1],[5,95]); return f'{100*a[:,0].sum()/a[:,1].sum():+.1f}% [{100*q[0]:+.1f},{100*q[1]:+.1f}] n={int(a[:,1].sum())}'
print('games',ng)
for b,v in sorted(first.items()): print('first price hour ET',b,len(v),'games',sorted(collections.Counter(v).items()))
for (b,h,ed),V in sorted(B.items(),key=lambda x:(x[0][0],x[0][2],str(x[0][1]))): w=sum(v[1] for v in V); print(f'{b:11s} {ed:.0%}+ {h!s:9s} {w}-{len(V)-w} | result {ci(V,2)} | value {ci(V,3)}')
