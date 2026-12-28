# Password lock, app side (iPhone-size browser, mocked GitHub, throwaway password). python3 tests/lock_test.py
import sys,re,json,base64,subprocess,os,secrets
sys.argv=['x']; src=open(os.path.join(os.path.dirname(os.path.abspath(__file__)),'app_test.py')).read(); cut=src.index('    def close(s): s.b.close()')+len('    def close(s): s.b.close()'); __file__=os.path.abspath(__file__); exec(src[:cut])
PW='test '+secrets.token_hex(8); ENV={**os.environ,'APP_KEY':PW,'LOCK_KEY_FILE':'/tmp/t/none'}
js=lambda c,t,e=ENV:subprocess.run(['node',ROOT+'auto/lock.mjs',c,'x'],input=t,capture_output=True,text=True,env=e,check=True).stdout
FILES=['ev_ledger.json','ev_pin_ledger.json','ev_pass_ledger.json','fp_today.json','fp_ledger.json','real_bets.json','bet_checks.json','live_tests_ledger.json','bonus_today.json','your_bets.json','argon_ledger.json','morning_ledger.json','night_ledger.json','paper_tests.json']
class L(App):
    def __init__(s,*a,**k): super().__init__(*a,**k); s.raw=[]; s.locked={}
    def body(s,path):
        t=App.body(s,path)
        if t is None or path not in FILES: return t
        if path not in s.locked: s.locked[path]=js('clean',t)
        return s.locked[path]
    def gh(s,r):
        if r.request.method=='PUT' and '/contents/' in r.request.url:
            p=r.request.url.split('/contents/')[1].split('?')[0]; s.raw.append((p,base64.b64decode(json.loads(r.request.post_data)['content']).decode())); return r.fulfill(status=200,json={'commit':{'sha':'abc'},'content':{'sha':'n'}})
        return App.gh(s,r)
with sync_playwright() as pw:
    a=L(pw).go(4500); vis=lambda q:a.p.is_visible(q)
    check('asks for the password',vis('#lockCard')); check('no scary error while locked',not vis('#nuErrBar')); check('no picks leak while locked','Over 141.5' not in a.p.inner_text('body'))
    a.p.fill('#lockPw','wrong one'); a.p.click('#lockGo'); a.p.wait_for_timeout(2500); check('wrong password refused',vis('#lockCard') and 'did not work' in a.txt('#lockMsg'),a.txt('#lockMsg')); check('wrong password not saved',a.p.evaluate("localStorage.getItem('de_lock_key')") is None)
    a.p.fill('#lockPw',PW); a.p.click('#lockGo'); a.p.wait_for_timeout(5000); check('unlocks',not vis('#lockCard'),a.txt('#lockMsg')); check('picks shown after unlock','Over 141.5' in a.p.inner_text('body')); check('password itself not stored',PW not in a.p.evaluate("JSON.stringify(localStorage)"))
    a.p.evaluate("1"); b=a.p.locator('[data-nu-check="placed_at"]').first; print('tick control',b.count())
    b.check(); a.p.wait_for_timeout(5000)
    w=[x for x in a.raw if x[0]=='bet_checks.json']; check('tick is saved scrambled',bool(w) and w[-1][1].startswith('DELOCK1.'),[x[0] for x in a.raw])
    if w: d=json.loads(js('smudge',w[-1][1])); check('jobs can read the app\'s save',len(d['checks'])>=len(json.load(open(ROOT+'bet_checks.json'))['checks']),len(d['checks']))
    a.p.reload(); a.p.wait_for_timeout(4500); check('still unlocked after restart',not vis('#lockCard') and 'Over 141.5' in a.p.inner_text('body'))
    a.mode='down'; a.p.reload(); a.p.wait_for_timeout(4000); check('offline shows saved data','Over 141.5' in a.p.inner_text('body')); a.mode='ok'
    old=dict(a.locked); PW2=PW+'x'; E2={**ENV,'APP_KEY':PW2}; a.locked={k:js('clean',js('smudge',v),E2) for k,v in old.items()}; a.p.reload(); a.p.wait_for_timeout(4500); check('changed password asks again',vis('#lockCard'))
    check('no page errors',not a.err,a.err); a.close()
    n=App(pw).go(4500); check('works before the switch (nothing locked)',not n.p.is_visible('#lockCard') and 'Over 141.5' in n.p.inner_text('body')); n.close()
print('PASSED',ok,'FAILED',bad)
