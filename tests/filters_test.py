# Bet filter regression test (Dec 25 2026): what counts as a bet, open, finished, and why a pick is test-only. python3 tests/filters_test.py  (mocked GitHub)
import sys
src=open(__file__.replace('filters_test','app_test')).read().split("with sync_playwright() as pw:")[0].replace('8124','8132'); exec(compile(src,'x','exec'))
from zoneinfo import ZoneInfo
NOW=now.astimezone(ZoneInfo('America/New_York')); D=NOW.date().isoformat(); YD=(NOW.date()-dt.timedelta(days=1)).isoformat()
def P(i,led='c',lg='NCAAB',mk='t',**k):
    p=dict(pick_id=('ev_' if led=='c' else 'evp_')+f'{lg}_g{i}_{mk}_over',league=lg,gid=f'g{i}',mk=mk,market={'t':'total','s':'spread','m':'moneyline'}[mk],side='over',commence_time=iso(300),matchup=f'Away{i} @ Home{i}',home=f'Home{i}',away=f'Away{i}',selection=f'Pick{i} x',line=140.5,book='fanduel',book_name='FanDuel',price=-110,ev=.03,fair_p=.54,status='OPEN',pnl=0,logged_at=iso(-3))
    p.update({'pin_ev':.03} if led=='c' else {'cons_ev':.03}); p.update(k); return p
BET=dict(bet=True,bet_kind='full',stake_u=1,verified=True,alerted_at=iso(-3),edge_at_alert=.03,slip_price=-110)
FPD=fpdata(); base=FPD['rows'][0]
other=copy.deepcopy(base); other.update(player='Both Sides',event_id='EB',side='Under')
gone=copy.deepcopy(base); gone.update(player='No Gap',event_id='EN',gap=-.2)
FPD['rows']=[base,other,gone]
paper=dict(event_id='EP',player='Paper Guy',side='Over',line=9.5,mk='player_points',stat='points',paper=True,status='WIN',pnl=.9,price=-110,book='draftkings',commence_time=iso(-200),logged_at=iso(-400),sport='NBA')
tick=lambda **k:dict(dict(placed_at=iso(-5),updated_at=iso(-5),missing_at=None,price=-110,book='draftkings'),**k)
C=[P(1,ev=.02,pin_ev=.045),P(2,ev=.02,pin_ev=.03),P(3,ev=.005,pin_ev=.04),P(4,pin_ev=None),P(5,mk='s'),P(6,mk='m',line=None),P(7,lg='NBA',ev=.06,pin_ev=.04),P(8,lg='NBA',ev=.06,pin_ev=.06),P(9,lg='NBA',ev=.06,pin_ev=.06,pin_close_fair=.50),
   P(10,lg='NBA',line=34.5,ev=.06,pin_ev=None),P(11,**BET),P(12,**dict(BET,slip_price=100,pin_close_fair=.515)),P(13,status='VOID')]
Q=[P(10,'q',lg='NBA',line=32.5,ev=.06,cons_ev=.01),P(11,'q',line=141.5,ev=.01,pin_close_fair=.40),P(13,'q',**BET)]
rb=lambda sel,**k:dict(dict(date=D,book='DraftKings',sport='NBA',matchup='X @ Y',type='Totals',selection=sel,odds=-110,wager=30,net=0,result='O',detail='Open'),**k)
bon='bonus|'+YD+'|x'
F={'ev_ledger.json':dict(picks=C,last_run=iso(-1)),'ev_pin_ledger.json':dict(picks=Q,last_run=iso(-1)),'live_tests_ledger.json':dict(picks=[]),'argon_ledger.json':dict(picks=[]),'early_ledger.json':dict(picks=[]),'night_ledger.json':dict(picks=[]),'morning_ledger.json':dict(picks=[]),'fp_ledger.json':dict(picks=[paper]),
 'real_bets.json':dict(bets=[rb('Parlay open',detail='Open (to pay $70.25)'),rb('Cash open',detail='Open (cash out $5.00)'),rb('Done bet',result='W',detail='Won',net=27.27)]),
 'your_bets.json':dict(through=YD,keep=[]),
 'bet_checks.json':dict(checks={'fp|EB|Both Sides|Over|14.5|player_points':tick(selection='Both Sides Over 14.5',commence_time=iso(300),row=dict(player='Both Sides')),'fp|EP|Paper Guy|Over|9.5|player_points':tick(placed_at=iso(-400),selection='Paper Guy Over 9.5',commence_time=iso(-200),stake_usd=20)})}
with sync_playwright() as pw:
    a=App(pw,fp=FPD); a.files={k:json.dumps(v) for k,v in F.items()}; a.go(4500); a.p.evaluate("document.querySelectorAll('#nuVPicks details').forEach(d=>d.open=true)")
    t=a.txt('#nuPicks'); rows=a.p.evaluate("[...document.querySelectorAll('#nuTestDetails article')].map(x=>x.innerText)") or []
    why=lambda n:next((r for r in rows if f'Pick{n} ' in r),'(missing) '+t[:900])
    for n,w in((1,'Waiting for a live check'),(2,"Pinnacle's edge is too small"),(3,"other books don't show enough edge"),(4,'has not priced this line'),(5,'College spreads are paper-only'),(6,'College moneylines are paper-only'),(7,"Pinnacle's edge is too small"),(8,'Waiting for a live check'),(9,'Line moved against it'),(10,"other books don't show enough edge")): check(f'test-only reason {n}: {w}',w in why(n),why(n))
    card=lambda n:next((x for x in a.p.eval_on_selector_all(':is(#nuPicks,#nuOther > div) > article','e=>e.map(x=>x.innerText)') if f'Pick{n} ' in x),'')
    check('Pinnacle at another line does not say skip',card(11) and 'Skip it.' not in card(11),card(11)); check('edge uses the price you were sent to',card(12) and 'Skip it.' not in card(12) and 'moved' not in card(12),card(12)); check('voided copy does not hide a live bet',card(13)!='')
    y=a.txt('#nuLive'); check('open uploads count as open',all(a.p.locator('#nuLive .op-row',has_text=n).get_attribute('data-g')=='3' for n in('Parlay open','Cash open')) and a.p.locator('#nuLive [data-res="w"]').count()==2,y)
    check('ticked paper prop gets its result',a.p.locator('#nuLive .op-row',has_text='Paper Guy').get_attribute('data-res')=='w',y); check('to-bet props match the Props tab','Fresh Guy' in t and 'No Gap' not in t and 'Both Sides Under' not in t,t[:900])
    a.tab('nuVFp'); f=a.txt('#nuFpBody'); check('Props tab hides them too','No Gap' not in f and 'Fresh Guy' in f,f[:400])
    a.tab('nuVResults'); lst=lambda:a.p.evaluate("[...document.querySelectorAll('#nuResults .nu-li')].map(x=>x.innerText).filter(t=>/\\+EV scanner \\(/.test(t))"); n0=len(lst())
    s=a.p.locator('#nuLogS'); s.focus(); s.select_option(label='+EV scanner (Pinnacle)'); a.p.wait_for_timeout(200); r=lst(); check('strategy menu filters the list',r and len(r)<n0 and all('(Pinnacle)' in x for x in r),(n0,r))
    a.p.locator('[data-nu-logf="done"]').click(); a.p.wait_for_timeout(200); check('Graded chip still works after the menu',not lst() and 'on' in a.p.get_attribute('[data-nu-logf="done"]','class') and 'No picks match these filters' in a.txt('#nuResults'),lst()); check('menu keeps its choice',a.p.evaluate("document.querySelector('#nuLogS').selectedOptions[0].text")=='+EV scanner (Pinnacle)')
    a.p.locator('[data-nu-logf="all"]').click(); a.p.locator('#nuLogS').select_option(index=0); a.p.wait_for_timeout(200); check('filters clear again',len(lst())==n0,len(lst())); check('no page errors',not a.err,a.err); a.close()
    # a bet kept for a late result stays after its upload is matched
    from_noon=dt.datetime.combine(NOW.date()-dt.timedelta(days=1),dt.time(12),ZoneInfo('America/New_York')).astimezone(dt.timezone.utc).strftime('%Y-%m-%dT%H:%M:%SZ')
    G=dict(F); G['bet_checks.json']=dict(checks={bon:dict(placed_at=from_noon,updated_at=from_noon,missing_at=None,selection='Utah Jazz to win',price='+270',stake='$25 max')}); G['your_bets.json']=dict(through=YD,keep=[bon])
    G['real_bets.json']=dict(bets=[rb('Utah Jazz to win',date=YD,matchup='Utah Jazz @ Y',odds=270,type='Moneyline',result='W',detail='Won',net=67.5,wager=25),rb('Old other',date=YD,result='L',detail='Lost',net=-30)])
    a=App(pw,fp=FPD); a.files={k:json.dumps(v) for k,v in G.items()}; a.go(4500); y=a.p.text_content('#nuLive'); check('kept bet still shown with its result','Utah Jazz' in y and '67.50' in y and 'Old other' not in y,y); a.close()
print('\nPASSED',ok,'FAILED',bad); sys.exit(1 if bad else 0)
