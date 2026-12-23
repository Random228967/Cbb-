# Your bets card, your own number, watchdog notices (v10.28): python3 tests/mybets_test.py  (mocked GitHub)
import re,json,sys; src=open(__file__.replace('mybets','argon_app')).read().split("with sync_playwright() as pw:")[0].replace("8125","8127").replace("        if f=='argon_ledger.json': t=json.dumps(L) if L else None","        if f in FILES: t=json.dumps(FILES[f]) if FILES[f] is not None else None"); exec(compile(src,'x','exec'))
from zoneinfo import ZoneInfo
et=lambda d=0:(dt.datetime.now(ZoneInfo('America/New_York'))+dt.timedelta(days=d)).strftime('%Y%m%d')
def T(id,**k):
    p=dict(id=id,gid=id,day=et(1),commence_time=iso(1400),home='Dayton Flyers',away='SE Louisiana Lions',matchup='SE Louisiana Lions @ Dayton Flyers',side='under',selection='Under 144.5',line=144.5,price=-110,book='fanduel',book_name='FanDuel',link='',worst_line=143.5,worst_price=-125,stake=15,bet=True,missing=0,status='OPEN',logged_at=iso(-10)); p.update(k); return p
def EV(i,**k):
    p=dict(pick_id=f'ev_NCAAB_z{i}_t_over',league='NCAAB',sport='ncaa-basketball',gid=f'z{i}',mk='t',market='total',side='over',commence_time=iso(200),matchup=f'Away{i} @ Home{i}',home=f'Home{i}',away=f'Away{i}',selection='Over 146.5',line=146.5,book='fanduel',book_name='FanDuel',price=-110,slip_price=-110,ev=.03,pin_ev=.03,fair_p=.54,status='OPEN',pnl=0,logged_at=iso(-3),alerted_at=iso(-3),bet=True,bet_kind='full',stake_u=1,verified=True,edge_at_alert=.03); p.update(k); return p
day0=now.astimezone(ZoneInfo('America/New_York')); past=-min(170,max(20,(day0.hour-1)*60+day0.minute-5))
NIGHT=dict(picks=[T('n1_n'),T('n2_n',selection='Over 150.5',side='over',line=150.5),T('w_n',day=et(),status='LOSS',pnl=-1,score='SE Louisiana 70, Dayton 74',commence_time=iso(past))],today=dict(day=et(1),openers=3),record={},updated_at=iso(-2))
AR=dict(led,picks=[P('ar1',selection='Butler Bulldogs +4.5',side='away',line=4.5,stake=6.25)])
tick=lambda **k:dict(placed_at=iso(-400),updated_at=iso(-400),missing_at=None,**k)
CK={'night|w_n':dict(tick(selection='Under 144.5',line=144.5,price=-110,book='fanduel',matchup='SE Louisiana Lions @ Dayton Flyers',commence_time=iso(past),stake_usd=15),got=dict(line=144,price=-105,stake=15,book='draftkings',at=iso(-300))),
 'ev|NCAAB_z9_t_over':tick(selection='Over 146.5',line=146.5,price=-110,book='fanduel',matchup='Away9 @ Home9',commence_time=iso(200),league='NCAAB')}
FILES={'argon_ledger.json':AR,'night_ledger.json':NIGHT,'morning_ledger.json':dict(picks=[],today={},record={}),'ev_ledger.json':dict(picks=[EV(8),EV(9)],last_run=iso(-1)),'ev_pin_ledger.json':dict(picks=[]),'health.json':dict(problems=[dict(id='night',text='The <b>night</b> watcher stopped.',since=iso(-30)),dict(id='scanner',text='SCANNERDUP',since=iso(-30))]),'fp_today.json':dict(rows=[],generated_at=iso(-5)),'fp_ledger.json':dict(picks=[])}
with sync_playwright() as pw:
    s=run(pw,led,ck=CK); p=s['p']
    if p.evaluate("document.body.classList.contains('nu-open')"): p.keyboard.press('Escape')
    p.click('[data-nu="nuVPicks"]'); p.wait_for_timeout(300); p.screenshot(path='/tmp/t/b0.png'); t=p.inner_text('#nuToday')
    check('closed card: risk and count','$30 at risk' in t and '4 not bet yet' in t,t); p.locator('#nuTodayBox summary').click(); p.wait_for_timeout(200); t=p.inner_text('#nuToday'); p.screenshot(path='/tmp/t/b1.png')
    check('waiting bets by tab','Over 146.5' in t and 'Under 144.5, Over 150.5' in t and 'Butler Bulldogs +4.5' in t and 'ARGON' in t and 'Totals, night before' in t,t); check('open bet listed','Open bets (1)' in t and 'Away9 @ Home9' in t,t); check('144 at your line is a push, alert line was... regraded','Finished today: 0–0–1, +$0.00' in t,t)
    n=p.inner_text('#nuNote'); check('watchdog note shown, escaped, no repeat','The <b>night</b> watcher stopped.' in n and 'SCANNERDUP' not in n,n)
    p.locator('[data-today-go="nuVArgon"]').click(); p.wait_for_timeout(300); check('jumps to the tab',p.evaluate("document.querySelector('.nu-view.on').id")=='nuVArgon')
    p.locator('[data-argon-key="argon|ar1"][data-argon-check="placed_at"]').check(); p.wait_for_timeout(900); h=p.inner_text('#nuSheet'); p.screenshot(path='/tmp/t/b2.png'); check('asks what you got','What did you get?' in h and p.input_value('#nuGotL')=='4.5' and p.input_value('#nuGotP')=='110' and p.input_value('#nuGotS')=='6.25' and p.input_value('#nuGotLs')=='1',h)
    p.fill('#nuGotP','50'); p.click('#nuGotSave'); check('bad odds refused','100 or more' in p.inner_text('#nuGotErr')); p.fill('#nuGotP','104'); p.fill('#nuGotL','44'); p.click('#nuGotSave'); check('typo line refused','far from' in p.inner_text('#nuGotErr')); p.fill('#nuGotL','5'); p.select_option('#nuGotPs','1'); p.click('#nuGotSave'); p.wait_for_timeout(3000)
    g=[x[1]['checks']['argon|ar1'] for x in s['puts'] if 'bet_checks' in x[0] and 'argon|ar1' in x[1].get('checks',{})]; check('saved to GitHub beside the alert number',g and g[-1].get('got',{}).get('line')==5 and g[-1]['got']['price']==104 and g[-1]['line']==4.5,g[-1:])
    p.click('[data-nu="nuVPicks"]'); p.wait_for_timeout(300); t=p.inner_text('#nuToday'); check('card stays open and shows it','Butler Bulldogs +5 +104 · $6.25' in t and '$36.25 at risk' in t,t); p.screenshot(path='/tmp/t/b3.png')
    p.locator('[data-today-edit="ev|NCAAB_z9_t_over"]').click(); p.wait_for_timeout(300); p.fill('#nuGotL','145.5'); p.fill('#nuGotS','20'); p.select_option('#nuGotB','fanatics'); p.click('#nuGotSave'); p.wait_for_timeout(500); t=p.inner_text('#nuToday'); check('edit from the card','Over 145.5' in t and '$26.25 at risk' in t and 'Fanatics' in t,t)
    p.click('[data-nu="nuVResults"]'); p.wait_for_timeout(300); t=p.inner_text('#nuResults'); check('results at your numbers','At the numbers you got'.lower() in t.lower() and '0.3 pts better' in t,t[:900])
    p.click('[data-nu="nuVMorning"]'); p.wait_for_timeout(200); p.locator('[data-morning-key="night|n1_n"][data-morning-check="missing_at"]').check(); p.wait_for_timeout(800); check('"Line wasn\'t there" asks nothing',not p.evaluate("document.body.classList.contains('nu-open')")); p.click('[data-nu="nuVArgon"]'); p.locator('[data-argon-key="argon|ar1"][data-argon-check="placed_at"]').uncheck(); p.wait_for_timeout(300); check('un-tick drops the number','got' not in p.evaluate("JSON.parse(localStorage.nu_checks)['argon|ar1']")); check('no page errors',not s['err'],s['err']); s['b'].close()
    s=run(pw,led,ck={},w=320); p=s['p']; 
    if p.evaluate("document.body.classList.contains('nu-open')"): p.keyboard.press('Escape')
    p.click('[data-nu="nuVPicks"]'); p.locator('#nuTodayBox summary').click(); check('small phone fits',p.evaluate("document.documentElement.scrollWidth<=321")); s['b'].close()
print('FAILED',bad); sys.exit(1 if bad else 0)
