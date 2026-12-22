import sys,json,gzip,glob,collections,datetime as dt
sys.path.insert(0,'/home/claude/cbb-/research/model_study')
import cbb_replay_score as S
B=S.first(lambda e:True,3,.015,0); G={}
for f in glob.glob('/tmp/sp/papi_cbb/2026-12-1[4-9]*.json')+glob.glob('/tmp/sp/papi_cbb/2026-12-20*.json'): j=json.load(open(f)); G[j['id']]=j
T=collections.defaultdict(list); M={}
for d in range(14,21):
    for f in sorted(glob.glob(f'/tmp/od/ticks/2026/12/{d}/*.gz')):
        for l in gzip.open(f,'rt'):
            try:q=json.loads(l)
            except Exception: continue
            if 'm' in q and 'home' in q: M[(q['m'],str(q['g']))]=q
            elif 'v' in q and q.get('k') in('m','s','t'): T[(q['s'],str(q['g']),q['b'],q['k'])].append((q['t'],q['v']))
dec=lambda o:1+(o/100 if o>0 else 100/-o); T_=lambda s:dt.datetime.fromisoformat(s.replace('Z','+00:00')).timestamp()
def j2(a,b): a,b=S.tok(a),S.tok(b); return len(a&b)/len(a|b)
c=collections.Counter(); ex=[]
for e in B:
    if e['g'] not in G: continue
    j=G[e['g']]; tip=T_(j['tip']); c['episodes Dec 14-20']+=1
    for src,book in(('sbr',e['b']),('pin','pinnacle')):
        best=None
        for (m,g),q in M.items():
            if m!=src or q['lg']!='NCAAB' or abs(T_(q['start'])-tip)>5400: continue
            for sw in(0,1):
                h,a=(q['home'],q['away']) if not sw else (q['away'],q['home']); s=j2(j['p1'],h)+j2(j['p2'],a)
                if best is None or s>best[0]: best=(s,g,sw)
        if not best or best[0]<.9: c[src+' game not found']+=1; continue
        L=T.get((src,best[1],book,e['mk']))
        if not L: c[src+' no line']+=1; continue
        for tag,off in(('+3m',3),('mid',e['life']/2)):
            at=tip-e['t']*60+off*60; v=[x for t,x in L if t<=at]
            if not v or at-max(t for t,x in L if t<=at)>1e9: c[f'{src} {tag} none yet']+=1; continue
            v=v[-1]
            if src=='sbr':
                line=None if e['mk']=='m' else (v[0] if e['mk']=='t' or not best[2] else -v[0]); pr=dec((v if e['mk']=='m' else v[1:])[e['s'] if e['mk']=='t' or not best[2] else 1-e['s']])
                ok=(line is None or line==e['L']) and pr>=e['pr']-.05; c[f'our book {tag} '+('CONFIRMED' if ok else 'NOT there')]+=1
                if tag=='+3m': ex.append((e['b'],e['mk'],e['L'],e['pr'],'ticks',line,round(pr,2),e['life'],round(e['ep'],3)))
            else: 
                if e['mk']=='t' and tag=='+3m': ex.append(('pin tick total',v,'our',e['L'],'vendor close',j['close'].get('t')))
for k,v in sorted(c.items()): print(k,v)
for x in ex[:24]: print(x)
