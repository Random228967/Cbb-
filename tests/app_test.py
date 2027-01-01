# App regression test (Dec 21 2026): drives index.html at iPhone size with mocked GitHub. Run before EVERY app release: python3 tests/app_test.py
import json,sys,re,datetime as dt,copy,base64
from playwright.sync_api import sync_playwright
import os,subprocess,atexit,time
ROOT=os.path.dirname(os.path.dirname(os.path.abspath(__file__)))+'/'
os.makedirs('/tmp/t',exist_ok=True); _srv=subprocess.Popen([sys.executable,'-m','http.server','8124','-d',ROOT],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL); atexit.register(_srv.kill); time.sleep(1); now=dt.datetime.now(dt.timezone.utc); iso=lambda m:(now+dt.timedelta(minutes=m)).strftime('%Y-%m-%dT%H:%M:%S.000Z')
def load(n): return json.load(open(ROOT+n))
ok=0; bad=[]
def check(name,c,info=''):
    global ok
    if c: ok+=1; print('PASS',name)
    else: bad.append(name); print('FAIL',name,str(info)[:400])
def evdata():
    ev=load('ev_ledger.json'); base=dict([p for p in ev['picks'] if p.get('bet')][-1],books3=None)   # books3: the newest real bet's own prices would replace the mocked ones
    def mk(i,**k): 
        p=copy.deepcopy(base); 
        for x in('skip_alerted_at','edge_now','alert_failed','note','pin_clv_ev','clv_ev'): p.pop(x,None)
        p.update(dict(pick_id=f'ev_NCAAB_test{i}_t_over',gid=f'test{i}',mk='t',market='total',side='over',selection=f'Over {140+i}.5',line=140+i+.5,league='NCAAB',matchup=f'Away{i} @ Home{i}',commence_time=iso(300),status='OPEN',bet=True,price=-110,slip_price=-110,book='fanduel',slip_link='https://sportsbook.fanduel.com/addToBetslip?marketId=1&selectionId=2',alerted_at=iso(-4),logged_at=iso(-5),pin_ev=.026,pin_close_fair=.5374,fair_p=.531,fair_src='consensus',ev=.0137,edge_at_alert=.026,stake_u=1,bet_kind='full',line_gap=1,snapshot={'fanduel':[140.5,-110,-110],'caesars':[141.5,-110,-110]},alt={})); p.update(k); return p
    ev['picks']=[p for p in ev['picks'] if p['status']!='OPEN']+[mk(1),mk(2,pin_close_fair=.49),mk(3,commence_time=iso(-20)),mk(4,alert_failed='push: sent 0/1'),mk(5,alerted_at=iso(-40)),mk(6,skip_alerted_at=iso(-2),edge_now=-.1),mk(7,alerted_at=iso(-90))]
    ev['last_run']=iso(-1); return ev
class App:
    def __init__(s,pw,token='tok',mode='ok',fp=None,ls=None,persist=None):
        s.b=pw.chromium.launch() if not persist else None
        s.c=s.b.new_context(viewport={'width':390,'height':844},is_mobile=True,has_touch=True,service_workers='allow'); s.mode=mode; s.puts=[]; s.fp=fp; s.err=[]; s.files={}
        s.c.route(re.compile(r'https://(api\.github\.com|raw\.githubusercontent\.com)/.*'),s.gh); s.c.route(re.compile(r'https://fonts\..*'),lambda r:r.abort())
        s.c.add_init_script("if(!localStorage.getItem('cbb_keys_v1')){localStorage.setItem('cbb_keys_v1',JSON.stringify({githubPat:%s}));%s}"%(json.dumps(token),ls or ''))
        s.c.add_init_script("new MutationObserver(()=>{const d=document.getElementById('nuOther');if(d&&!d.open&&!window.keepShut)d.open=true}).observe(document,{childList:true,subtree:true})")   # 'Other bets' starts closed; opened here so its cards can be clicked
        s.p=s.c.new_page(); s.p.on('pageerror',lambda e:s.err.append(str(e)))
    def body(s,path):
        if path in s.files: return s.files[path]
        if path=='ev_ledger.json':
            e=evdata(); e['last_run']=iso(-1 if s.mode!='deadscan' else -120); return json.dumps(e)
        if path=='ev_pin_ledger.json': return json.dumps({'picks':[],'last_run':iso(-1 if s.mode!='deadscan' else -120)})
        if path=='fp_today.json': return json.dumps(s.fp or load(path))
        if path=='status/ev_scan.json': return json.dumps({'last_run':iso(-1 if s.mode!='deadscan' else -120)})
        if path=='ev_pass_ledger.json' and s.mode=='deadscan': return json.dumps({'picks':[],'last_run':iso(-120)})
        if path=='bet_checks.json':   # his real ticks on the same line as a made-up bet would hide it
            c=load(path); c['checks']={k:v for k,v in c['checks'].items() if 'Over 14' not in str(v.get('selection'))}; return json.dumps(c)
        try: return open(ROOT+path).read()
        except Exception: return None
    def gh(s,r):
        u=r.request.url; auth=r.request.headers.get('authorization')
        if s.mode=='down': return r.abort()
        raw=u.startswith('https://raw')
        if raw: path=u.split('/main/')[-1].split('/odds-data/')[-1]
        elif '/contents/' in u: path=u.split('/contents/')[1].split('?')[0]
        else: return r.fulfill(status=200,json={'workflow_runs':[]})
        if not raw and s.mode=='401' : return r.fulfill(status=401,json={'message':'Bad credentials'})
        if not raw and s.mode=='403': return r.fulfill(status=403,json={'message':'rate limit'})
        if r.request.method=='PUT':
            s.puts.append((path,json.loads(base64.b64decode(json.loads(r.request.post_data)['content'])) if path.endswith('json') else None)); return r.fulfill(status=200,json={'commit':{'sha':'abc'},'content':{'sha':'n'}})
        t=s.body(path)
        if t is None: return r.fulfill(status=404,json={})
        if raw or 'raw' in (r.request.headers.get('accept') or ''): return r.fulfill(status=200,body=t)
        if s.mode=='emptychecks' and path=='bet_checks.json': return r.fulfill(status=200,json={'sha':'x','content':''})
        return r.fulfill(status=200,json={'sha':'x','content':base64.b64encode(t.encode()).decode()})
    def go(s,w=3500):   # v10.26.0: the app opens on Picks
        s.p.goto('http://127.0.0.1:8124/index.html'); s.p.wait_for_timeout(w); s.first=s.p.evaluate("document.querySelector('.nu-view.on').id")
        if not s.p.evaluate("document.body.classList.contains('nu-open')"): s.p.click('[data-nu="nuVPicks"]'); s.p.wait_for_timeout(200)
        return s
    def tab(s,v): s.p.click(f'[data-nu="{v}"]'); s.p.wait_for_timeout(400)
    def txt(s,sel): return s.p.inner_text(sel)
    def close(s): s.b.close()
FP=load('fp_today.json')
def fpdata():
    d=copy.deepcopy(FP); R=[r for r in d['rows'] if r.get('mine')]; base=copy.deepcopy(R[0]); rows=[]
    def mk(n,**k):
        r=copy.deepcopy(base); r.update(dict(player=n,event_id='E'+n[:2],mk='player_points',stat='points',side='Over',line=14.5,proj=22,gap=.5,minutes=32,n_books=6,p_model=.8,p_market=.56,edge=.5,commence_time=iso(300),bet_state='now',play_now=True,stake='$20',priced_at=iso(-10),bet_now_at=iso(-10),mine=dict(book='draftkings',name='DraftKings',price=-110,edge=.5,link='https://sportsbook.draftkings.com/?outcomes=1'),best=dict(book='betmgm',name='BetMGM',price=-105),books3={'draftkings':{'price':-110,'link':'https://sportsbook.draftkings.com/?outcomes=1'},'fanduel':{'price':-118,'link':'https://sportsbook.fanduel.com/addToBetslip?marketId=1&selectionId=2'}},pin=None)); r.pop('wait_reason',None); r.pop('checked_live',None); r.update(k); return r
    d['rows']=[mk('Fresh Guy',p_market=.53,pin=dict(line=14.5,over=102,under=-136,fair=.462,ev=-.118)),mk('Stale Guy',priced_at=iso(-200)),mk('Started Guy',commence_time=iso(-15)),mk('Losing Guy',p_market=.49),mk('Edge Guy',p_market=.505),mk('Waiting Guy',bet_state='wait',play_now=False,wait_reason='X questionable')]; d['generated_at']=iso(-5); d['alert_error']=None; d['paper']=False; return d
def quiet():   # made-up boosts (one open, one used) and no real totals or goalie bets, so the day's real bets can't change the 'to bet' count
    et=dt.datetime.now(dt.timezone(dt.timedelta(hours=-5))); day=lambda n:(et+dt.timedelta(days=n)).strftime('%Y-%m-%d')
    tok=lambda i,st:dict(id=f'q{i}',order=i,type='single',status=st,stake='$5',title=f'Made-up boost {i}',game='A @ B',rule='r',legs=[dict(text='Leg',price='-110')],est_odds='+100',win='50%',why='w',steps=[])
    f={n:json.dumps({'picks':[]}) for n in('morning_ledger.json','night_ledger.json','early_ledger.json','live_tests_ledger.json')}
    f['bonus_today.json']=json.dumps(dict(day=day(-1),until=day(1),note='',footer='',tokens=[tok(1,'open'),tok(2,'used')])); return f
with sync_playwright() as pw:
    print('--- normal'); a=App(pw,fp=fpdata()); a.files=quiet(); a.go(); t=a.txt('#nuPicks'); a.p.screenshot(path='/tmp/t/picks.png',full_page=False)
    check('no page errors',not a.err,a.err); check('version',a.p.evaluate('document.documentElement.dataset.build')=='v10.42.17')
    cards=a.p.eval_on_selector_all(':is(#nuPicks,#nuOther > div) > article','e=>e.map(x=>x.innerText)')
    c=lambda n: next((x for x in cards if f'Over {140+n}.5' in x),'')
    check('fresh 2.6% college bet is not called moved','moved' not in c(1),c(1)); check('break-even shown','Break-even price: -113' in c(1),c(1))
    check('moved bet says skip','Skip it' in c(2),c(2)); check('started bet has no make-bet button','Make ' not in c(3),c(3)); check('old signal warned','ago. Fewer than half' in c(5),c(5)); check('skip-text bet shows skip','Skip it' in c(6),c(6))
    check('undelivered alert banner','did not reach your phone' in a.txt('#nuNote'),a.txt('#nuNote')); check('count',a.txt('#nuCount').startswith('5 to bet'),a.txt('#nuCount'))
    y=a.p.evaluate("document.querySelector('#nuPicks article').getBoundingClientRect().top"); check('first bet is visible without scrolling',y<420,y)
    check('Other bets open: page still fits the phone',a.p.locator('#nuOther[open]').count()==1 and a.p.evaluate('document.documentElement.scrollWidth')<=391,a.p.evaluate('document.documentElement.scrollWidth'))
    # sheet
    a.p.locator(':is(#nuPicks,#nuOther > div) > article',has_text='Over 142.5').locator('[data-nu-open]').click(); a.p.wait_for_timeout(300); check('sheet shows skip warning','Skip it' in a.txt('#nuSheet'),a.txt('#nuSheet')); a.p.keyboard.press('Escape'); check('escape closes sheet',not a.p.evaluate("document.body.classList.contains('nu-open')"))
    # exclusive ticks
    k='ev|NCAAB_test1_t_over'; box=lambda f:a.p.locator(f'[data-nu-check="{f}"][data-nu-key="{k}"]')
    box('placed_at').check(); a.p.wait_for_timeout(200); box('missing_at').check(); a.p.wait_for_timeout(300); st=a.p.evaluate("JSON.parse(localStorage.nu_checks)['%s']"%k); check('placed and missing never both',bool(st['missing_at']) and not st['placed_at'],st)
    a.p.wait_for_timeout(2500); pt=[x for x in a.puts if x[0]=='bet_checks.json']; check('ticks saved with all earlier ticks',pt and len(pt[-1][1]['checks'])>=136,len(pt))
    # open section survives refresh
    a.p.evaluate("document.querySelector('#nuTestDetails') && (document.querySelector('#nuTestDetails').open=true)")
    # props
    a.tab('nuVFp'); f=a.txt('#nuFpBody'); a.p.evaluate("document.querySelector('#nuFpBody article').scrollIntoView()"); a.p.screenshot(path='/tmp/t/props.png'); mk=f.split('Waiting for the injury')[0]
    check('started prop is gone','Started Guy' not in f); check('fresh prop offered','Fresh Guy' in mk); fc=a.p.locator('#nuFpBody article',has_text='Fresh Guy').first.inner_text(); check('prop card shows price against fair, not model edge',"1.2% better than books' fair" in fc,fc[:300]); check('no model edge on prop cards','Model edge' not in f); check('books and model chance side by side','53%' in fc and '80%' in fc and 'too high' in fc,fc[:400]); h=a.p.evaluate("document.querySelector('#nuFpBody article .nu-meta').getBoundingClientRect().height"); check('prop heading not squeezed',h<110,h); check('stale and 3%+ worse props wait, Pinnacle does not block','over an hour ago' in f and 'worse than the market' in f and '3.6% worse than the market' in f and 'Bets to make · 1' in f,f[:900]); check('old scanner bet is off the list','Over 147.5' in a.p.text_content('#nuRest') and 'TOO OLD' in a.p.text_content('#nuRest') and 'Over 147.5' not in a.p.text_content('#nuPicks')); check('fresh price age','Price checked' in mk)
    card=a.p.locator('#nuFpBody article',has_text='Fresh Guy'); a.c.on('page',lambda p:p.close()); card.locator('[data-fp-book="fanduel"]').click(); a.p.wait_for_timeout(300); card.locator('[data-fp-bet]').check(); a.p.wait_for_timeout(900); check('ticking a bet opens no popup',not a.p.evaluate("document.body.classList.contains('nu-open')"))
    row=[v for kk,v in a.p.evaluate('JSON.parse(localStorage.nu_checks)').items() if 'Fresh Guy' in kk][0]['row']; check('records the book you tapped',row['mine']['book']=='fanduel' and row['mine']['price']==-118,row['mine'])
    f=a.txt('#nuFpBody'); check('ticked prop leaves bets to make','Fresh Guy' not in f.split('Waiting for the injury')[0].split('Bets you made')[0],f[:300])
    names="[...document.querySelectorAll('#nuFpBody details%s')].map(d=>d.querySelector('summary').innerText.replace(/[\\d$+−.,–-]+/g,'#'))"
    a.p.evaluate("document.querySelectorAll('#nuFpBody details').forEach(d=>d.open=true)"); was=a.p.evaluate(names%''); a.p.locator('#nuFpBody article',has_text='Fresh Guy').locator('[data-fp-bet]').uncheck(); a.p.wait_for_timeout(300); check('un-tick works right away','Fresh Guy' in a.txt('#nuFpBody').split('Waiting for the injury')[0])
    left=[x for x in a.p.evaluate(names%'') if x in was]; still=a.p.evaluate(names%'[open]'); check('opened sections stay open after redraw',left and all(x in still for x in left),(was,left,still))   # by name: how many sections there are depends on the day's real bets
    for v in('nuVResults','nuVFp','nuVBonus','nuVSettings','nuVPicks'): 
        a.tab(v); w=a.p.evaluate('document.documentElement.scrollWidth'); check(v+' no sideways scroll, has content',w<=391 and len(a.txt('#'+v))>40,w)
    check('still no page errors',not a.err,a.err)
    # offline
    a.p.wait_for_timeout(800); a.mode='down'; a.c.set_offline(True); a.p.goto('http://127.0.0.1:8124/index.html'); a.p.wait_for_timeout(3500); check('opens offline with bets','Over 144.5' in a.txt('#nuPicks') and 'Over 141.5' in a.txt('#nuRest')); a.tab('nuVFp'); check('props available offline','Stale Guy' in a.txt('#nuFpBody')); check('offline warned','reach GitHub' in a.txt('#nuErrBar'),a.txt('#nuErrBar')); a.close()
    print('--- token refused'); a=App(pw,mode='401').go(); check('401: picks still load','Over 141.5' in a.txt('#nuPicks')); check('401: told why','token was refused' in a.txt('#nuNote'),a.txt('#nuNote')); check('401: never writes ledger',not a.puts); a.close()
    a=App(pw,mode='403').go(); check('rate limit: picks still load','Over 141.5' in a.txt('#nuPicks')); check('rate limit: token not blamed','token' not in a.txt('#nuNote')); a.close()
    a=App(pw,mode='deadscan').go(); from zoneinfo import ZoneInfo; z=dt.datetime.now(ZoneInfo('America/New_York')); mn=z.hour*60+z.minute; check('dead scanner warned (8 AM to 11:30 PM only)',('has not run for 1' in a.txt('#nuNote'))==(480<=mn<1410)); a.close()
    print('--- unreadable checkmark file'); a=App(pw,mode='emptychecks').go(); a.p.locator('[data-nu-check="placed_at"]').first.check(); a.p.wait_for_timeout(7000); check('unreadable file is never overwritten',not [x for x in a.puts if x[0]=='bet_checks.json'],a.puts); a.close()
    print('--- +EV off'); a=App(pw,ls="localStorage.setItem('cbb_settings_v8',JSON.stringify({evMode:0,githubRepo:'Random228967/Cbb-'}))",fp=fpdata()).go(); a.tab('nuVFp'); check('props load with +EV off','Fresh Guy' in a.txt('#nuFpBody'),a.txt('#nuFpBody')[:100]); a.close()
    print('--- alert link'); a=App(pw); d=dict(s='Over 142.5',g='A @ B',l='NCAAB',t=iso(300),p=-110,b='fanduel',f=.53,e=2.6,su=1,k='NCAAB_test2_t_over',u='https://evil.example.com/x',ln=142.5,a=[]); h=base64.b64encode(json.dumps(d).encode()).decode().replace('+','-').replace('/','_').rstrip('=')
    a.p.goto('http://127.0.0.1:8124/index.html#nupick='+h); a.p.wait_for_timeout(3500); t=a.txt('#nuSheet'); check('alert sheet updates to skip when line moved','Skip it' in t,t); check('no foreign link',"evil" not in a.p.inner_html('#nuSheet')); a.close()
    print('--- v10.19 fixes'); a=App(pw); e=evdata(); vo=copy.deepcopy(e['picks'][-6]); vo.update(pick_id='ev_NCAAB_test9_t_over',gid='test9',selection='Over 149.5',status='VOID'); e['picks'].append(vo)
    for x in e['picks']:
        if x['pick_id']=='ev_NCAAB_test1_t_over': x['alt']={'draftkings':{'price':-105,'line':141.5,'ev':0},'fanatics':{'price':-120,'line':143.5,'ev':0}}
    a.files={'ev_ledger.json':json.dumps(e),'live_tests_ledger.json':json.dumps({'picks':[dict(pick_id='nhl_goalie_old',test='nhl_goalie',sport='NHL',selection='Old Goalie ML',game='A @ B',price=-120,bet=True,stake_u=.5,status='WIN',pnl=.8333,commence_time=iso(-9*1440),logged_at=iso(-9*1440))]})}; a.go()
    pk=a.txt('#nuPicks'); check('voided bet not offered','149.5' not in pk); check('old goalie bet rolls off','Old Goalie' not in pk)
    a.p.evaluate("nuOpenSheet(nuList.filter(x=>x.key=='ev|NCAAB_test1_t_over')[0])") if a.p.evaluate("typeof nuOpenSheet")=='function' else a.p.locator(':is(#nuPicks,#nuRest) .nu-card',has_text='Over 141.5').locator('[data-nu-open]').click()
    a.p.wait_for_timeout(400); sh=a.txt('#nuSheet'); check('same-line price on other book','DraftKings -105' in sh,sh); check('other line is labelled','at 143.5' in sh,sh)
    a.p.evaluate("document.querySelectorAll('[data-ev-book]').forEach(x=>{x.removeAttribute('target');x.href='#'})"); a.p.click('[data-ev-book="draftkings"]'); a.p.reload(); a.p.wait_for_timeout(3500); a.tab('nuVPicks')
    a.p.locator(':is(#nuPicks,#nuRest) .nu-card',has_text='Over 141.5').locator('[data-nu-check="placed_at"]').check(); a.p.wait_for_timeout(2500); c=[x[1]['checks'].get('ev|NCAAB_test1_t_over') for x in a.puts if x[0]=='bet_checks.json']; check('tick saves the book tapped, after a reload',c and c[-1]['book']=='draftkings' and c[-1]['price']==-105,c); a.close()
    d=fpdata(); d['rows'][0]['proj']='<img src=x onerror=window.pwn=1>'; a=App(pw,fp=d).go(); a.tab('nuVFp'); a.p.wait_for_timeout(500); check('data file text cannot run as code',not a.p.evaluate('window.pwn')); a.close()
    print('--- bigger bet'); a=App(pw); e=evdata()
    for x in e['picks']:
        if x['pick_id']=='ev_NCAAB_test1_t_over': x.update(stake_u=1.5,sizing='big edge',edge_at_alert=.07,pin_close_fair=.565)
        if x['pick_id']=='ev_NCAAB_test2_t_over': x.update(stake_u=1.5,sizing='big edge',edge_at_alert=.07,pin_close_fair=.55)
        if x['pick_id']=='ev_NCAAB_test4_t_over': x.update(alert_failed=None,edge_at_alert=.2,pin_close_fair=.63)
        if x['pick_id']=='ev_NCAAB_test5_t_over': x.update(alerted_at=iso(-4),stake_u=1.5,sizing='big edge',edge_at_alert=.07,pin_close_fair=.63)
    a.files={'ev_ledger.json':json.dumps(e),'night_ledger.json':json.dumps({'picks':[]})}; a.go(); cd=lambda n:a.p.locator('#nuPicks .nu-card',has_text=n).inner_text(); check('big edge says bet $45','1.5u bet ($45)' in cd('Over 141.5'),cd('Over 141.5')); check('big edge has a BET MORE tag','BET MORE · $45' in cd('Over 141.5'),cd('Over 141.5')); check('normal bets have no BET MORE tag','BET MORE' not in cd('Over 142.5')+cd('Over 144.5')+cd('Over 145.5')); check('edge over 15%: check the price, $30','Check the price first' in cd('Over 144.5') and 'full bet ($30)' in cd('Over 144.5') and 'Check the price first' not in cd('Over 141.5'),cd('Over 144.5')); check('edge now over 15%: back to $30','full bet ($30)' in cd('Over 145.5'),cd('Over 145.5')); a.p.screenshot(path='/tmp/t/big.png',full_page=True); check('edge now under 6%: back to $30','full bet ($30)' in cd('Over 142.5'),cd('Over 142.5')); a.close()
    print('--- v10.20'); a=App(pw,ls="localStorage.setItem('cbb_settings_v8',JSON.stringify({unitSize:25,evMode:1,githubRepo:'Random228967/Cbb-'}));localStorage.setItem('cbb_ledger_v1','[{\"pick_id\":\"x\"}]')"); a.go(); check('unit is $30','$30' in a.txt('#nuSub'),a.txt('#nuSub')); check('old ledger moved out of storage',a.p.evaluate("localStorage.getItem('cbb_ledger_v1')")is None); check('old ledger copy kept',a.p.evaluate("caches.open('deep-edge-data').then(c=>c.match('./kept/old_college.json')).then(r=>r?r.text():'')").find('pick_id')>0); check('old ledger file not downloaded',not [u for u in a.puts if u[0]=='ledger.json'])
    a.tab('nuVResults'); check('results tab draws','Real bets' in a.txt('#nuResults') and 'never sent' in a.txt('#nuResults')); check('real bets match the record on Picks',a.p.evaluate("document.querySelector('#nuSentCard b').textContent.split(' ')[0]==document.querySelector('#nuRec').textContent"),a.p.evaluate("document.querySelector('#nuSentCard').textContent")); check('no on-track wording on real bets','On track' not in a.p.evaluate("document.querySelector('#nuSentCard').textContent")); a.tab('nuVSettings'); a.p.click('#nuAdv'); a.p.wait_for_timeout(300); check('token screen opens',a.p.is_visible('#setGhPat') and a.p.is_visible('#btnShowBackups')); a.p.fill('#setGhPat','newtok'); a.p.click('#btnSaveKeys'); check('token saves',a.p.evaluate("JSON.parse(localStorage.getItem('cbb_keys_v1')).githubPat")=='newtok'); a.p.screenshot(path='/tmp/t/set.png'); a.p.click('#nuBack'); a.p.wait_for_timeout(300); check('back to picks',a.p.is_visible('#nuVSettings')); check('v10.20 no errors',not a.err,a.err); a.close()
    print('--- real data, real clock'); a=App(pw); a.files={'ev_ledger.json':open(ROOT+'ev_ledger.json').read(),'ev_pin_ledger.json':open(ROOT+'ev_pin_ledger.json').read()}; a.go(); a.p.screenshot(path='/tmp/t/real.png'); print(a.txt('#nuNote')[:200],'|',a.txt('#nuCount'),'|',a.txt('.nu-rec')[:260].replace('\n',' ')); a.tab('nuVFp'); a.p.screenshot(path='/tmp/t/realfp.png'); print(a.txt('#nuFpRec')[:120].replace('\n',' ')); check('real data no errors',not a.err,a.err)
    ms=a.p.evaluate("(()=>{const t=performance.now();for(let i=0;i<5;i++)document.dispatchEvent(new Event('visibilitychange'));return (performance.now()-t)/5})()"); print('  redraw ms',round(ms,1)); a.close()
with sync_playwright() as pw:
    print('--- v10.23 women'); W={'updated_at':iso(-10),'record':{'main':{'w':3,'l':2,'n':5,'move':1.2}},'up':[dict(id='1',t=iso(120),h='Home <b>X</b>',a='Away U',nu=False,fair=-20,open=-15.5,bk={'draftkings':dict(first=-15.5,cur=-16.5,ho=-110,ao=-110),'fanduel':dict(first=-15.5,cur=-15.5,ho=-110,ao=-110)},pick=dict(s=1,line=-15.5,price=-110,b='fanduel',e=4.5),hi=dict(miss=[['Jane Doe',31.2,2]],news=[dict(who='Jane Doe',says='Jane Doe is out',title='t',url='javascript:alert(1)',src='paper.com',at='Dec 20')]),ai=dict(miss=[],news=[]),note=None),
      dict(id='2',t=iso(-5),h='Started H',a='Started A',nu=False,fair=-3,open=None,bk={},pick=None)],'done':[dict(id='3',t=iso(-2000),h='Hh',a='Aa',nu=False,fair=-5,bk={},pick=dict(s=-1,line=9.5,price=-110,b='draftkings',e=4),score=[70,65],cur=8.5)]}
    a=App(pw); a.files={'ncaaw_today.json':json.dumps(W)}; a.go(); check('opens on Picks',a.first=='nuVPicks',a.first); a.tab('nuVResults'); a.p.locator('#nuWbbBox > summary').click(); w=a.txt('#nuWbb'); check('women pick, books, absence shown','−15.5' in w and 'FanDuel' in w and 'Jane Doe (31 min a game) has missed 2 straight' in w and 'was ' in w,w[:900])
    check('started women game hidden','Started' not in w); check('women result graded','Won' in w,w); check('women text is escaped, no script links','<b>X</b>' in w and 'javascript:' not in a.p.inner_html('#nuWbb')); check('women tab says paper','Paper test' in w); check('tab order',a.p.evaluate("[...document.querySelectorAll('.nu-nav button')].map(b=>b.dataset.nu.slice(3)).join()")=='Picks,Fp,Morning,Results,Bonus,Settings')
    check('tabs fill the bar',a.p.evaluate("(()=>{const n=document.querySelector('.nu-nav').getBoundingClientRect(),b=[...document.querySelectorAll('.nu-nav button')].pop().getBoundingClientRect();return n.right-b.right<12})()")); check('nav labels fit',a.p.evaluate("[...document.querySelectorAll('.nu-nav button')].every(b=>b.scrollWidth<=b.clientWidth+1)")); check('women no page errors',not a.err,a.err); a.close()
    a=App(pw); e=evdata()
    for x in e['picks']:
        if x['pick_id']=='ev_NCAAB_test1_t_over': x.pop('slip_link',None); x.update(book='fanduel',event_link='https://sportsbook.fanduel.com/basketball/e/e-v-e-36462643',verified=False)
    a.files={'ev_ledger.json':json.dumps(e)}; a.go(); c1=a.p.locator(':is(#nuPicks,#nuRest) .nu-card',has_text='Over 141.5'); check('unchecked total warns','Not checked live' in c1.inner_text(),c1.inner_text()); c1.locator('[data-nu-open]').click(); a.p.wait_for_timeout(400); sh=a.txt('#nuSheet'); check('game page link is not called a slip','Opens this game in FanDuel' in sh and 'in your slip.' not in sh,sh); check('FanDuel button opens the game page','e-v-e-36462643' in a.p.get_attribute('[data-ev-book="fanduel"]','href')); a.close()
    a=App(pw); a.go(); a.p.screenshot(path='/tmp/t/picks.png'); a.tab('nuVResults'); a.p.locator('#nuWbbBox > summary').click(); a.p.wait_for_timeout(300); a.p.screenshot(path='/tmp/t/women.png'); a.close()
with sync_playwright() as pw:
    print('--- paper test list'); a=App(pw); a.files={'paper_tests.json':json.dumps({'groups':[{'title':'Running','tests':[dict(name='Test <b>A</b>',what='What it does',now='3-2',n=5,need=100,picks=[dict(title='Open',rows=['Guy <i>X</i> Over 2.5 shots'])])]}]})}; a.go(); a.tab('nuVResults')
    a.p.locator('#nuPaperList summary').click(); a.p.wait_for_timeout(200); t=a.txt('#nuPaperList'); check('paper tests listed and escaped','1 paper tests running' in t and 'Test <b>A</b>' in t and '5 of 100 graded' in t,t); check('paper picks listed and escaped','Guy <i>X</i> Over 2.5 shots' in t,t); a.p.evaluate("nuRenderResults()") if a.p.evaluate("typeof nuRenderResults")=='function' else None; check('list stays open',a.p.evaluate("document.querySelector('#nuPaperList').open")); a.close()
with sync_playwright() as pw:
    print('--- v10.37.0 bonus gray'); et=dt.datetime.now(dt.timezone(dt.timedelta(hours=-5))); bt=lambda i:dict(id=f'b{i}',order=i,type='single',status='open',stake='$5',title=f'Boost {i}',game='A @ B',rule='r',legs=[dict(text='Leg',price='-110')],est_odds='+100',win='50%',why='w',steps=[])
    a=App(pw); a.files={'bonus_today.json':json.dumps(dict(day=(et-dt.timedelta(days=1)).strftime('%Y-%m-%d'),until=(et+dt.timedelta(days=1)).strftime('%Y-%m-%d'),note='',footer='',tokens=[bt(1),bt(2)]))}; a.go(); a.tab('nuVBonus')
    gray=lambda n: a.p.locator('#nuBonusBody article',has_text=f'Boost {n}').evaluate("e=>Number(getComputedStyle(e).opacity)<.6"); tk=lambda n,f: a.p.locator('#nuBonusBody article',has_text=f'Boost {n}').locator(f'[data-bonus-check="{f}"]')
    check('unticked bonus is not gray',not gray(1) and not gray(2)); tk(1,'placed_at').click(); a.p.wait_for_timeout(300); a.p.screenshot(path='/tmp/t/bonus.png'); check('placed bonus grays out, others do not',gray(1) and not gray(2))
    a.p.keyboard.press('Escape'); a.p.reload(); a.p.wait_for_timeout(3500); a.tab('nuVBonus'); check('still gray after a reload',gray(1) and not gray(2)); tk(1,'placed_at').click(); a.p.wait_for_timeout(300); check('un-ticked bonus is normal again',not gray(1))
    tk(2,'missing_at').click(); a.p.wait_for_timeout(300); check('line-wasn\'t-there bonus grays out',gray(2)); check('bonus no page errors',not a.err,a.err); a.close()
with sync_playwright() as pw:
    print('--- v10.42.6 FantasyPros props are paper'); d=fpdata(); d['paper']=True; a=App(pw,fp=d); a.files=quiet(); a.go(); t=a.txt('#nuPicks'); check('paper prop is not on Picks','Fresh Guy' not in t and 'BET NOW' not in t,t[:300])
    a.tab('nuVFp'); f=a.txt('#nuFpBody'); check('paper prop is on the FP tab, marked, no button','Fresh Guy' in f and 'PAPER TEST' in f.upper() and 'BET NOW' not in f and not a.p.locator('#nuFpBody a.nu-big').count(),f[:400]); card=a.p.locator('#nuFpBody article',has_text='Fresh Guy').inner_text(); check('all three books on the card, also past the price limit','DraftKings' in card and 'FanDuel' in card and '-118' in card.replace('\u2212','-') and 'Fanatics' in card and 'not offered' in card and 'worse than fair' in card,card); a.p.locator('#nuFpBody article',has_text='Fresh Guy').screenshot(path='/tmp/t/prop.png'); check('no bets heading','Paper test picks' in f and 'Bets to make' not in f,f[:200]); check('paper props no page errors',not a.err,a.err); a.close()
with sync_playwright() as pw:
    print('--- v10.42.8 injury-held late props are paper'); d=fpdata(); fg=next(r for r in d['rows'] if r['player']=='Fresh Guy'); next(r for r in d['rows'] if r['player']=='Edge Guy').update(p_market=.53); fg.update(paper_only=True,paper_why='Held for a questionable teammate until under 2 hours before tip'); a=App(pw,fp=d); a.files=quiet(); a.go(); t=a.txt('#nuPicks'); check('held-late prop is not on Picks, others stay','Fresh Guy' not in t and 'Edge Guy' in t and 'BET NOW' in t,t[:400])
    a.tab('nuVFp'); f=a.txt('#nuFpBody'); card=a.p.locator('#nuFpBody article',has_text='Fresh Guy').inner_text(); check('held-late prop marked paper, no button','PAPER TEST' in card.upper() and 'Held for a questionable' in card and not a.p.locator('#nuFpBody article',has_text='Fresh Guy').locator('a.nu-big').count() and 'Bets to make' in f and 'Paper test picks' in f,card); check('held-late no page errors',not a.err,a.err); a.close()
print('\nPASSED',ok,'FAILED',bad)
sys.exit(1 if bad else 0)
