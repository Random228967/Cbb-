# ARGON tab test (v10.24): python3 tests/argon_app_test.py  (mocked GitHub, never touches the real repo)
import json,sys,re,datetime as dt,base64,subprocess,atexit,time,os
from playwright.sync_api import sync_playwright
ROOT=os.path.dirname(os.path.dirname(os.path.abspath(__file__))); srv=subprocess.Popen([sys.executable,'-m','http.server','8125','-d',ROOT],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL); atexit.register(srv.kill); time.sleep(1); os.makedirs('/tmp/t',exist_ok=True)
now=dt.datetime.now(dt.timezone.utc); iso=lambda m:(now+dt.timedelta(minutes=m)).strftime('%Y-%m-%dT%H:%M:%SZ'); bad=[]
def check(n,c,i=''):
    print('PASS' if c else 'FAIL',n,'' if c else str(i)[:300]); bad.extend([] if c else [n])
E0=dict(home=dict(miss=[],news=[]),away=dict(miss=[],news=[]))
def P(id,**k):
    p=dict(id=id,gid=id,day='d',wave=1,commence_time=iso(3),matchup='Butler Bulldogs @ Duke Blue Devils',book='draftkings',mk='s',side='home',line=-9.5,price=-110,p_sharp=.5,sharp_src='Pinnacle',p_model=.64,p_blend=.584,implied=.5238,edge=.0602,limit=-116,selection='Duke Blue Devils -9.5',stake=6.25,link='https://sportsbook.draftkings.com/leagues/basketball/ncaab',flags=E0,logged_at=iso(-60),status='OPEN',pnl=0); p.update(k); return p
led=dict(schema='argon_v1',picks=[P('a_g',flags=dict(home=dict(miss=[['Cam <b>X</b>',31,2]],news=[]),away=dict(miss=[],news=[dict(title='<img src=x onerror=window.HACK=1> out for game',url='javascript:alert(1)')]))),P('b_g',selection='Moved Team +4.5',line=4.5,now=dict(line=3.5,price=-110,edge=.02,limit=-110)),
 P('c_t',mk='t',side='over',selection='Over 140.5',line=140.5,status='WIN',pnl=5.68,score='A 70 @ B 80',clv=.02,commence_time=iso(-3*1440)),P('d_g',status='LOSS',pnl=-5,stake=5,clv=-.01,commence_time=iso(-2*1440))],
 days={'d':dict(used=12.5,w1=dict(at=iso(-60),games=20,picks=2))},board=dict(at=iso(-4),day='d',games=18,blocked=3,norate=1,bad=0,ratings='2026-12-21',ratings_err=None,used=12.5,cap=25,
 watch=[dict(selection='Under 145.5',matchup='A @ B',t=iso(3),price=-108,p_sharp=.5,p_model=.55,edge=.011,why='Below the 4.6% floor')],boost=[dict(selection='Kansas ML',matchup='Iowa St @ Kansas',t=iso(3),price=-130,p_sharp=.555,raw_ev=-.018)]))
def run(pw,L,ck=None,hash_='',w=390):
    b=pw.chromium.launch(); c=b.new_context(viewport=dict(width=w,height=844),is_mobile=True,has_touch=True,service_workers='block'); S=dict(puts=[],err=[])
    def gh(r):
        u=r.request.url
        if r.request.method=='PUT': S['puts'].append((u,json.loads(base64.b64decode(json.loads(r.request.post_data)['content'])))); return r.fulfill(status=200,json=dict(commit=dict(sha='a'),content=dict(sha='n')))
        f=u.split('/main/')[-1] if 'raw.git' in u else u.split('/contents/')[-1].split('?')[0]
        if f=='argon_ledger.json': t=json.dumps(L) if L else None
        elif f=='bet_checks.json': t=json.dumps(dict(checks=ck or {}))
        else:
            try: t=open(ROOT+'/'+f).read()
            except Exception: t=None
        if t is None: return r.fulfill(status=404,json={})
        if 'raw' in u.split('/')[2] or 'raw' in (r.request.headers.get('accept') or ''): return r.fulfill(status=200,body=t)
        return r.fulfill(status=200,json=dict(sha='x',content=base64.b64encode(t.encode()).decode()))
    c.route(re.compile(r'https://(api\.github\.com|raw\.githubusercontent\.com)/.*'),gh); c.route(re.compile(r'https://(fonts|sportsbook)\..*'),lambda r:r.abort())
    c.add_init_script("if(!localStorage.getItem('cbb_keys_v1'))localStorage.setItem('cbb_keys_v1',JSON.stringify({githubPat:'t'}))")
    p=c.new_page(); p.on('pageerror',lambda e:S['err'].append(str(e))); p.goto('http://127.0.0.1:8125/index.html'+hash_); p.wait_for_timeout(3500); S.update(p=p,c=c,b=b); return S
with sync_playwright() as pw:
    s=run(pw,led,hash_='#argon'); p=s['p']
    check('alert opens the ARGON tab',p.evaluate("document.querySelector('.nu-view.on').id")=='nuVArgon'); t=p.inner_text('#nuArgon'); p.screenshot(path='/tmp/t/argon1.png'); p.screenshot(path='/tmp/t/argon_full.png',full_page=True)
    check('budget',"$12.50 of $25" in t,t[:200]); check('waves','2 picks' in t and 'Not run yet' in t); check('stake and limit','$6.25' in t and '-116 or better' in t); check('moved pick says pass','PASS NOW' in t.upper() and 'at or below the 4.6% floor' in t)
    check('record','1–1' in t and '+$0.68' in t); check('text escaped',not p.evaluate('window.HACK') and p.evaluate("document.querySelectorAll('#nuArgon a[href^=\"javascript\"]').length")==0)
    e30=p.locator('#nuArgon .nu-box').first.inner_text(); check('boost list shown at 30%, no boost buttons','+11.0%' in e30 and p.locator('[data-argon-boost]').count()==0 and '% boost' not in ' '.join(p.locator('#nuArgon button').all_inner_texts()),e30)
    p.locator('[data-argon-open="a_g"]').click(); p.wait_for_timeout(300); h=p.inner_text('#nuSheet'); p.screenshot(path='/tmp/t/argon_sheet.png'); check('sheet: stake, DraftKings only','$6.25' in h and 'DraftKings' in h and 'Fanatics' not in h and 'FanDuel' not in h,h); check('sheet does not claim a filled slip','in your slip' not in h,h); check('sheet: price limit','-116 or better' in h)
    p.locator('#nuSheet [data-nu-sheet-check="placed_at"]').check(); p.wait_for_timeout(2600); check('tick saved under its own key',any('argon|a_g' in x[1].get('checks',{}) for x in s['puts'] if 'bet_checks' in x[0]),[x[0] for x in s['puts']])
    check('tick shows on the card',p.locator('[data-argon-key="argon|a_g"][data-argon-check="placed_at"]').is_checked())
    p.click('[data-nu="nuVPicks"]'); p.wait_for_timeout(300); check('ARGON stays out of Picks','Moved Team' not in p.inner_text('#nuVPicks')); check('no page errors',not s['err'],s['err'])
    for w in (390,360):
        p.set_viewport_size(dict(width=w,height=844)); p.wait_for_timeout(150); check(f'nav fits at {w}',p.evaluate("[...document.querySelectorAll('.nu-nav button')].every(b=>b.scrollWidth<=b.clientWidth+1)&&document.documentElement.scrollWidth<=innerWidth"),p.evaluate("[...document.querySelectorAll('.nu-nav button')].map(b=>[b.scrollWidth,b.clientWidth])"))
    s['b'].close(); s=run(pw,None,hash_='#argon'); check('before the first run','has not run yet' in s['p'].inner_text('#nuArgon')); check('no errors when empty',not s['err'],s['err']); s['b'].close()
print('FAILED',bad)
