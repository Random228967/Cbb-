# python3 tests/smallconf_test.py : offline test of auto/smallconf.py with a fake ESPN (never touches the network or the real files)
import sys,os,json,tempfile,shutil,datetime as dt
R=os.path.dirname(os.path.dirname(os.path.abspath(__file__))); sys.path.insert(0,R+'/auto'); T=tempfile.mkdtemp(); os.makedirs(T+'/auto'); shutil.copy(R+'/auto/smallconf_prior.json',T+'/auto/'); os.chdir(T); json.dump({},open('smallconf_lines.json','w'))
import smallconf as S; bad=[]
def ok(n,c,i=''): print('PASS' if c else 'FAIL',n,'' if c else i); bad.extend([] if c else [n])
now=S.now; pri=json.load(open('auto/smallconf_prior.json'))
M=list(S.MEAC); O=sorted((t for t in pri['teams'] if t not in M),key=lambda t:-pri['teams'][t][0])[:80]; conf={t:'m' for t in M}; conf.update({t:'c%d'%(i//8) for i,t in enumerate(O)}); TE=M+O
def gm(i,d,h,a,c,fin,hs=70,as_=60): return dict(id=str(i),date=d.strftime('%Y-%m-%dT%H:%MZ'),season=dict(type=2),status=dict(type=dict(completed=fin,name='STATUS_FINAL' if fin else 'STATUS_SCHEDULED',state='post' if fin else 'pre')),competitions=[dict(neutralSite=False,conferenceCompetition=c,competitors=[dict(homeAway='home',score=str(hs),team=dict(id=h,location='T'+h,conferenceId=conf[h])),dict(homeAway='away',score=str(as_),team=dict(id=a,location='T'+a,conferenceId=conf[a]))])])
E={}; n=0; st=dt.datetime(2026,12,1,18,tzinfo=dt.timezone.utc)
for k in range(14):
    for j in range(40):
        h,a=TE[(j*2+k)%88],TE[(j*2+k*3+9)%88]
        if conf[h]==conf[a] or h==a: continue
        n+=1; E.setdefault((st+dt.timedelta(k)).strftime('%Y%m%d'),[]).append(gm(n,st+dt.timedelta(k),h,a,False,True,75+(k%5),66+(j%7)))
nxt=now+dt.timedelta(hours=20); key=nxt.astimezone(S.NY).strftime('%Y%m%d'); E.setdefault(key,[]).append(gm(9001,nxt,M[0],M[1],True,False)); E[key].append(gm(9002,nxt,O[0],O[1],True,False))
line={}; SP={}
def dk(i):
    if i in line: x=line[i]; return None if x is None else dict(open={},cur=dict(spread=SP.get(i,-3.),hp=-110,ap=-110,total=x,op=-112,up=-108))
    if i in('9001','9002'): return dict(open={},cur=dict(spread=None,hp=None,ap=None,total=None,op=None,up=None))
    k=int(i); h=next(g for v in E.values() for g in v if g['id']==i)['competitions'][0]['competitors']; w=pri['teams']; return dict(open={},cur=dict(spread=-(w[h[0]['team']['id']][0]-w[h[1]['team']['id']][0]),hp=-110,ap=-110,total=144.,op=-110,up=-110))
S.J=lambda u:dict(events=E.get(u.split('dates=')[1][:8],[])); S.dk=dk
S.main('full'); L=json.load(open(S.FILE)); g=L['games'].get('9001'); ok('MEAC game has a number',bool(g and g['own'])); ok('MEAC is a small conference','m' in L['small_conf'],L['small_conf']); ok('no pick before a line',not L['picks']); ok('lines saved',len(json.load(open(S.LINES)))==n)
SP['9001']=round(-g['own']['margin'])+5.; own=g['own']['total']; line['9001']=round(own)-6.; S.main('watch'); L=json.load(open(S.FILE)); p=L['picks'][0]; ok('Over logged at first line',len(L['picks'])==1 and p['side']=='Over' and p['price']==-112 and p['meac'],L['picks'])
q=L['spread_picks']; ok('spread logged apart from totals',len([x for x in q if x['game_id']=='9001'])==1 and q[0]['side']=='home' and q[0]['mk']=='spread' and q[0]['price']==-110 and L['record']['all']['open']==1,q)
b=open(S.FILE).read(); S.main('watch'); ok('no write when nothing changed',open(S.FILE).read()==b)
S.now=now+dt.timedelta(minutes=40); line['9001']+=2; SP['9001']-=1; S.main('watch'); L=json.load(open(S.FILE)); ok('one pick only, move recorded',len(L['picks'])==1 and len(L['games']['9001']['hist'])==2)
E[key][0 if E[key][0]['id']=='9001' else next(i for i,x in enumerate(E[key]) if x['id']=='9001')]=gm(9001,nxt,M[0],M[1],True,True,90,80); S.now=now+dt.timedelta(hours=30); S.main('full'); L=json.load(open(S.FILE)); p=L['picks'][0]
ok('graded, +2 points, first number held 40 min',p['status']=='WIN' and p['clv_pts']==2 and p['held_min']==40 and p['got_worse'],p); ok('record',L['record']['meac']['w']==1 and L['record']['all']['propose'] is False,L['record'])
q=L['spread_picks'][0]; ok('spread graded, +1 point, still one pick',len(L['spread_picks'])==1 and q['clv_pts']==1 and q['status']==('WIN' if 10+q['home_line']>0 else 'LOSS' if 10+q['home_line']<0 else 'PUSH') and L['record']['spreads']['n']==1 and L['record']['all']['n']==1,q)
g=dict(now=dict(spread=-3),own=dict(margin=20),pool=True,meac=False); LL={}; S.look_spread(LL,dict(id='1'),g,dict(cur=dict(spread=-3.))); ok('spread already up before the test: no pick',not LL and g['sfirst']=='missed')
shutil.rmtree(T); print('FAILED '+', '.join(bad) if bad else 'ALL PASS'); sys.exit(bool(bad))
