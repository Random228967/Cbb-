# Dec 26 2026: all three book buttons use the live check's own prices and slip links (books3). Run: python3 tests/books3_test.py
import sys,os,re,json,base64,subprocess,shutil
sys.argv=[sys.argv[0]]; ROOT=os.path.dirname(os.path.dirname(os.path.abspath(__file__)))+'/'
FAN='https://fanatics.onelink.me/5kut?deep_link_value=consume-betslip&af_force_deeplink=true&pid=share_bet&deep_link_sub1=%7B%22legs%22%3A%5B%7B%22eventId%22%3A%221%22%2C%22marketId%22%3A%222%22%2C%22selectionId%22%3A%223%22%7D%5D%7D'
bad=[]
def check(n,c,i=''):
    print('PASS' if c else 'FAIL',n,'' if c else str(i)[:500])
    if not c: bad.append(n)
# 1. scanner, in a copy, with mocked feeds: Fanatics is in the live check and must be saved with the bet
W='/tmp/books3_scan'; shutil.rmtree(W,ignore_errors=True); os.makedirs(W); shutil.copytree(ROOT+'auto',W+'/auto'); shutil.copytree(ROOT+'tests',W+'/tests')
n=json.load(open(W+'/auto/notify.json')); n.update(alerts='on',odds_api='on'); json.dump(n,open(W+'/auto/notify.json','w'))
m=open(W+'/tests/scanner_mock.mjs').read(); a="bookmakers:[{key:'fanduel'"; assert a in m
m=m.replace(a,"bookmakers:[{key:'fanatics',markets:[{key:'totals',outcomes:[{name:'Over',point:FDL,price:-112,link:'%s'},{name:'Under',point:FDL,price:-108}]}]},{key:'fanduel'"%FAN); open(W+'/tests/scanner_mock.mjs','w').write(m)
for f in ('/tmp/scanner_test_state.json','/tmp/ev_sent_alerts.json','/tmp/oa_cache_NCAABt.json'):
    if os.path.exists(f): os.remove(f)
env=dict(os.environ,GITHUB_TOKEN='x',GH_TOKEN='x',GITHUB_REPOSITORY='a/b',ODDS_API_KEY='x',NTFY_TOPIC='')
r=subprocess.run(['node','--import','./tests/scanner_mock.mjs','auto/ev_scan.mjs'],cwd=W,env=env,capture_output=True,text=True,timeout=120)
if os.path.exists('/tmp/scanner_test_state.json'): subprocess.run(['node',ROOT+'tests/open_state.mjs','/tmp/scanner_test_state.json'],check=True)   # the scanner saves locked files
st=json.load(open('/tmp/scanner_test_state.json')) if os.path.exists('/tmp/scanner_test_state.json') else {'files':{}}
P=[p for f in ('ev_ledger.json','ev_pin_ledger.json') if f in st['files'] for p in json.loads(base64.b64decode(st['files'][f]['c']))['picks'] if p.get('bet')]
check('scanner made a bet',P,r.stdout[-900:]+r.stderr[-500:])
check('scanner saved the Fanatics price and link',P and all(p['books3']['fanatics']=={'price':-112,'line':148.5,'link':FAN} for p in P),P and P[0].get('books3'))
# 2. app
src=open(ROOT+'tests/app_test.py').read().split('\nwith sync_playwright')[0]; __file__=ROOT+'tests/app_test.py'; exec(compile(src,'app','exec'))
def chk2(n,c,i=''):
    print('PASS' if c else 'FAIL',n,'' if c else str(i)[:500])
    if not c: bad.append(n)
base=evdata; 
def evdata():
    e=base(); q=[p for p in e['picks'] if p['pick_id'].endswith('test1_t_over')][0]; q['alt']={'draftkings':{'price':190,'line':q['line'],'ev':-.1}}
    q['books3']={'fanduel':{'price':-110,'line':q['line'],'link':q['slip_link']},'draftkings':{'price':-115,'line':q['line'],'link':'https://sportsbook.draftkings.com/?outcomes=0OU1'},'fanatics':{'price':-112,'line':q['line'],'link':FAN}}
    return e
with sync_playwright() as pw:
    a=App(pw).go(); 
    a.p.locator('#nuPicks > article',has_text='Over 141.5').locator('[data-nu-open]').click(); a.p.wait_for_timeout(400)
    grab=lambda:a.p.eval_on_selector_all('#nuSheet [data-ev-book]','e=>e.map(x=>[x.textContent,x.href,x.className])')
    R=grab(); print(R); a.p.screenshot(path='/tmp/t/books3.png')
    d={k:x for k,x in zip(('DraftKings','FanDuel','Fanatics'),R)}
    chk2('Fanatics shows its price and is green','-112' in d['Fanatics'][0] and ' alt' not in d['Fanatics'][2],d)
    chk2('Fanatics opens the filled bet slip','consume-betslip' in d['Fanatics'][1] and 'selectionId' in d['Fanatics'][1],d)
    chk2('DraftKings uses the live price, not the old feed price','-115' in d['DraftKings'][0] and 'outcomes=' in d['DraftKings'][1],d)
    pick=dict(s='Over 199.5',g='Away9 @ Home9',l='NCAAB',t=iso(200),p=-110,b='fanduel',f=.55,e=4,u='https://sportsbook.fanduel.com/addToBetslip?marketId=1&selectionId=2',k='NCAAB_new_t_over',ln=199.5,a=[['fanatics',-112,199.5,FAN],['draftkings',-115,199.5,'https://evil.example/x']],x3=1)
    a.p.goto('about:blank'); a.p.goto('http://127.0.0.1:8124/index.html#nupick='+base64.urlsafe_b64encode(json.dumps(pick).encode()).decode().rstrip('=')); a.p.wait_for_timeout(3500); R=grab()
    chk2('fresh alert: Fanatics price and slip work before the file updates',len(R)==3 and '-112' in R[2][0] and 'consume-betslip' in R[2][1],R); chk2('foreign link refused','evil' not in a.p.inner_html('#nuSheet'))
    pick.update(k='NCAAB_new2_t_over',a=[],x3=1); a.p.goto('about:blank'); a.p.goto('http://127.0.0.1:8124/index.html#nupick='+base64.urlsafe_b64encode(json.dumps(pick).encode()).decode().rstrip('=')); a.p.wait_for_timeout(3500); R=grab()
    chk2('no Fanatics line: button says so and opens the app','Open Fanatics' in R[2][0] and 'fanatics.onelink.me/5kut/katbw37x' in R[2][1],R)
    er=[e for e in a.err if 'Access is denied for this document' not in e]   # about:blank between checks
    chk2('no page errors',not er,er); a.close()
print('FAILED' if bad else 'ALL PASS',bad); sys.exit(bool(bad))
