# Live bars on open bets (v10.41): python3 tests/live_bar_test.py  (mocked GitHub and ESPN)
import re,json,sys; src=open(__file__.replace('live_bar_test','argon_app_test')).read().split("with sync_playwright() as pw:")[0].replace("8125","8131").replace("        if f=='argon_ledger.json': t=json.dumps(L) if L else None","        if f in FILES: t=json.dumps(FILES[f]) if FILES[f] is not None else None").replace("    p=c.new_page();","    c.route(re.compile(r'https://site\\.api\\.espn\\.com/.*'),espn); p=c.new_page();"); exec(compile(src,'x','exec'))
from zoneinfo import ZoneInfo
D=now.astimezone(ZoneInfo('America/New_York')).date().isoformat()
def tm(d,l,n,a): return dict(id=a,displayName=d,shortDisplayName=n,location=l,name=n,abbreviation=a)
T=dict(WSH=tm('Washington Wizards','Washington','Wizards','WSH'),TOR=tm('Toronto Raptors','Toronto','Raptors','TOR'),NY=tm('New York Knicks','New York','Knicks','NY'),UTAH=tm('Utah Jazz','Utah','Jazz','UTAH'),BOS=tm('Boston Celtics','Boston','Celtics','BOS'),CHI=tm('Chicago Bulls','Chicago','Bulls','CHI'),SA=tm('San Antonio Spurs','San Antonio','Spurs','SA'),MICH=tm('Michigan Wolverines','Michigan','Wolverines','MICH'),MSU=tm('Michigan State Spartans','Michigan State','Spartans','MSU'),OAK=tm('Oakland Golden Grizzlies','Oakland','Golden Grizzlies','OAK'),AKR=tm('Akron Zips','Akron','Zips','AKR'))
def st(s,q=0,c='0:00'): return dict(period=q,displayClock=c,type=dict(state=s,completed=s=='post',detail='Final' if s=='post' else f'{c} - {q}',shortDetail='Final' if s=='post' else f'{c} - {q}'))
G={'1':['nba','WSH',33,'TOR',44,st('in',2,'8:33')],'2':['nba','NY',100,'UTAH',98,st('post',4)],'3':['nba','BOS',0,'CHI',0,st('pre')],'4':['mens-college-basketball','OAK',60,'MSU',75,st('in',2,'5:00')],'5':['mens-college-basketball','AKR',10,'MICH',9,st('in',1,'12:00')]}
BOX={'1':[('Collin Murray-Boyles','4','3','1','0-1'),('RJ Barrett','20','2','2','4-5'),('Bench Guy',)],'2':[('Jaren Jackson Jr.','18','6','2','1-4'),('Sat Out',)]}
CALLS=[]; DOWN=[False]
def comp(g): return dict(status=g[5],competitors=[dict(homeAway='home',score=str(g[4]),team=T[g[3]]),dict(homeAway='away',score=str(g[2]),team=T[g[1]])])
def espn(r):
    u=r.request.url; CALLS.append(u); lg=u.split('/sports/')[1].split('/')[1]
    if DOWN[0]: return r.abort()
    if '/scoreboard' in u: return r.fulfill(status=200,headers={'access-control-allow-origin':'*'},json=dict(events=[dict(id=k,date=iso(-60) if g[5]['type']['state']!='pre' else iso(90),competitions=[comp(g)]) for k,g in G.items() if g[0]==lg]))
    k=u.split('event=')[1]; r.fulfill(status=200,headers={'access-control-allow-origin':'*'},json=dict(header=dict(competitions=[comp(G[k])]),boxscore=dict(players=[dict(team=dict(id='x'),statistics=[dict(labels=['PTS','REB','AST','3PT'],athletes=[dict(athlete=dict(displayName=b[0]),stats=list(b[1:])) for b in BOX.get(k,[])])])])))
rb=lambda sel,game,**k:dict(dict(date=D,book='DraftKings',sport='NBA',matchup=game,type='x',selection=sel,odds=-104,wager=30,net=0,result='O',detail='Open (to pay $58.84)'),**k)
WT='WAS Wizards @ TOR Raptors'
BETS=[rb('Collin Murray-Boyles Under 15.5 Points',WT),rb('RJ Barrett Over 14.5 Points',WT,wager=31),rb('Murray-Boyles Nobody Under 3.5 Assists',WT,wager=32),rb('Bench Guy Over 5.5 Rebounds',WT,wager=33),rb('Washington Wizards +3.5',WT,wager=34),
 rb('Jaren Jackson Jr Over 12.5 Points','NY Knicks @ UTA Jazz',wager=35),rb('3 Pick SGPx: Toronto Raptors ML, Wizards-Raptors Under 232.5, Chicago Bulls +22.5','Wizards @ Raptors 7:30 PM, Celtics @ Bulls 8:10 PM',wager=36),
 rb('Oakland @ Michigan State Under 120.5','Oakland @ Michigan State',sport='NCAAM',wager=37),rb('3 Pick SGP: Raptors ML, Under 5.5, 25+',WT,wager=38),rb('Boston Celtics ML','BOS Celtics @ CHI Bulls',wager=39),rb('Boston Celtics 1st Quarter Winner','SA Spurs @ BOS Celtics',wager=40),rb('Washington Under 22.5 Points',WT,wager=41),rb('Raptors -3.5','Raptors',wager=42,result='W',detail='Won')]
E0_=dict(picks=[]); FILES={'bonus_today.json':dict(day='2020-01-01',tokens=[]),'argon_ledger.json':dict(led,picks=[]),'early_ledger.json':E0_,'night_ledger.json':E0_,'morning_ledger.json':dict(picks=[],today={},record={}),'ev_ledger.json':dict(picks=[],last_run=iso(-1)),'ev_pin_ledger.json':E0_,'health.json':dict(problems=[]),'fp_today.json':dict(rows=[],generated_at=iso(-5)),'fp_ledger.json':E0_,'live_tests_ledger.json':E0_,'real_bets.json':dict(bets=BETS),'your_bets.json':dict(through='2020-01-01',keep=[])}
def esc(s):
    p=s['p']
    if p.evaluate("document.body.classList.contains('nu-open')"): p.keyboard.press('Escape')
    return p
def cards(p): return {c.split('\n')[0]:c for c in p.evaluate("[...document.querySelectorAll('#nuLive .nu-card>div')].slice(1).map(d=>d.innerText)")}
def cols(p): return p.evaluate("Object.fromEntries([...document.querySelectorAll('#nuLive .nu-card>div')].slice(1).map(d=>[d.innerText.split('\\n')[0].split('$')[1],[...d.querySelectorAll('.lv-leg')].map(x=>x.dataset.col).join('')]))")
with sync_playwright() as pw:
    s=run(pw,led,ck={}); p=esc(s); p.wait_for_timeout(2500); c=cards(p); k=cols(p); by=lambda w:next((v for q,v in c.items() if q.endswith('$'+str(w))),''); p.locator('#nuLive').screenshot(path='/tmp/t/live.png')
    check('his screenshot: 4 of 15.5 under, 2nd quarter = green','4 / 15.5' in by(30) and 'On track' in by(30) and 'WSH 33, TOR 44 · 8:33 - 2' in by(30) and k['30']=='w',by(30))
    R=p.evaluate("[...document.querySelectorAll('#nuLive .op-row')].map(x=>[+x.dataset.g,x.dataset.res||'',x.innerText.split('$')[1].slice(0,2)])"); g=[r[0] for r in R]; res={r[2]:r[1] for r in R}
    check('one list named Open: live, then won/lost, then not started',p.inner_text('#nuLive').startswith('Open') and p.locator('#nuToday,#nuTodayBox').count()==0 and [x for i,x in enumerate(g) if not i or g[i-1]!=x]==[0,2,3],R)
    check('won and lost are marked, also while the game is still on',res=={**res,'31':'w','35':'w','42':'w','37':'l','41':'l'} and all(res[x]=='' for x in('30','32','33','34','36','39')),res); check('settled bets have no bar',p.locator('#nuLive .op-done .lv-leg').count()==0); check('not started shows its start time','Starts ' in by(39),by(39))
    check('over already passed = won','Won' in by(31) and '20 / 14.5' in by(31),by(31)); check('unknown player: no guess','Not in the box score yet' in by(32) and k['32']=='',by(32)); check('has not come in yet: 0','0 / 5.5' in by(33),by(33))
    check('spread far from covering = red','Down 11' in by(34) and 'lose by under 3.5' in by(34) and k['34']=='l',(by(34),k['34'])); check('finished over, Jr. with a dot','18 / 12.5' in by(35) and 'Won' in by(35),by(35))
    check('each parlay leg has its own bar, later game waits',by(36).startswith('3 legs') and k['36'][0]=='w' and len(k['36'])==2 and 'Not started' in by(36) and '77 / 232.5' in by(36),(by(36),k['36']))
    check('college: the right Michigan, under already gone = lost','135 / 120.5' in by(37) and 'Lost' in by(37),by(37)); check('a leg it cannot read gets no bar',by(38).count('No live bar')==2 and len(k['38'])==1,by(38))
    check('not started or not trackable: at the bottom, no bar',k['39']=='' and k['40']=='',(by(39),by(40))); check('team total','33 / 22.5' in by(41) and 'Lost' in by(41),by(41)); check('settled upload is in the list as won','Won' in by(42),by(42)); check('box scores only for games that began',not any('event=3' in u for u in CALLS)); check('nothing about his bets is sent out',not any(re.search('murray|barrett|draft|58',u,re.I) for u in CALLS))
    n=len(CALLS); BOX['1'][0]=('Collin Murray-Boyles','14','3','1','0-1'); G['1'][5]=st('in',3,'6:00'); p.evaluate("window.dispatchEvent(new Event('x'))"); p.wait_for_timeout(21000); k=cols(p); c=cards(p); check('moves by itself, green to red','14 / 15.5' in by(30) and k['30']=='l',(by(30),k['30'])); new=CALLS[n:]; check('a round asks only for games that are on',sum('scoreboard' in u for u in new)==0 and 0<sum('summary' in u for u in new)<=8,new)
    DOWN[0]=True; p.wait_for_timeout(21000); c=cards(p); check('ESPN down: last bars stay','14 / 15.5' in by(30),c); check('no page errors',not s['err'],s['err']); s['b'].close(); DOWN[0]=False
    s=run(pw,led,ck={},w=320); p=esc(s); p.wait_for_timeout(2000); check('small phone fits',p.evaluate("document.documentElement.scrollWidth<=321") and cards(p)); s['b'].close()
    FILES['real_bets.json']=dict(bets=[]); s=run(pw,led,ck={}); check('no bets: nothing shown, nothing asked',s['p'].inner_text('#nuLive')==''); s['b'].close()
print('FAILED',bad); sys.exit(1 if bad else 0)
