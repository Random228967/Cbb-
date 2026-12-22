# S4: do off-market prop gaps right after a teammate is ruled out pay? Joins S6 episodes with archived NBA injury reports (first change to Out, 24+ projected min the day before/that day).
import sys,json,os,datetime as dt,glob,collections
A=sys.argv[1:3]; sys.argv=['x']+A
import gap_life_score as G
S=G.S; tips={}; 
for f in glob.glob(f'{S.D}/gaps/*.json'): j=json.load(open(f)); tips[j['id']]=j['tip']
mins=collections.defaultdict(dict); team=collections.defaultdict(dict)
for f in sorted(glob.glob(f'{S.D}/fp/*.json')):
    for p in json.load(open(f))['p']: mins[S.cn(p[0])][os.path.basename(f)[:10]]=p[6]
bt={}
for f in glob.glob(f'{S.D}/box/*.json'):
    d=os.path.basename(f)[:10]
    for b in json.load(open(f)): bt[(d,S.cn(b[2]))]=b[1]
out=collections.defaultdict(list)   # (day, team) -> minutes of day (ET) when a 24+ min player was newly ruled out
for f in glob.glob('/tmp/sp/inj_hist/*.json'):
    d=os.path.basename(f)[:10]
    for m,p,a,b in json.load(open(f))['ch']:
        n=S.cn(p)
        if b!='Out' or a is None: continue      # already out in the day's first report = not news
        v=[x for k,x in mins[n].items() if k<=d and x>0][-5:]
        if not v or max(v)<24: continue
        t=bt.get((d,n)) or next((bt[k] for k in sorted(bt,reverse=True) if k[1]==n and k[0]<d),None)
        if t: out[(d,t)].append((m,p))
print('news events',sum(map(len,out.values())),'team-days',len(out))
def tag(e):
    tip=dt.datetime.fromisoformat(tips[e['g']].replace('Z','+00:00')); at=tip-dt.timedelta(minutes=600-e['t']); et=at-dt.timedelta(hours=5); m=et.hour*60+et.minute; t=bt.get((e['d'],S.fl(S.names.get(e['p'],'?'))))
    q=[m-x for x,_ in out.get((e['d'],t),[]) if -15<=m-x<=60]; return bool(q) and et.date().isoformat()==e['d']
for d in(0,1,3,10):
    B=G.first(lambda e:e['life']>d); N=[e for e in B if tag(e)]; G.show(f'alive >{d} min, teammate just ruled out',N); G.show(f'alive >{d} min, no news',[e for e in B if not tag(e)])
    if d==3: G.show('   news, Overs',[e for e in N if e['s']==0]); G.show('   news, Unders',[e for e in N if e['s']==1])
N=[e for e in G.first(lambda e:True) if tag(e)]; print('median life after news',S.med([e['life'] for e in N]) if N else None)
