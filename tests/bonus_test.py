# Bonuses tab buttons (v10.29): python3 tests/bonus_test.py  (mocked GitHub)
import json,sys; src=open(__file__.replace('bonus','argon_app')).read().split("with sync_playwright() as pw:")[0].replace("8125","8128").replace("        if f=='argon_ledger.json': t=json.dumps(L) if L else None","        if f in FILES: t=json.dumps(FILES[f])\n        elif f=='argon_ledger.json': t=json.dumps(L) if L else None"); exec(src)
from zoneinfo import ZoneInfo
day=dt.datetime.now(ZoneInfo('America/New_York')).strftime('%Y-%m-%d'); U='https://sportsbook.fanduel.com/addToBetslip?marketId=42.1&selectionId=2'
tok=lambda i,**k:dict(dict(id=i,order=1,title='Token '+i,status='open',type='single',stake='$25 max',game='A @ B',rule='r',legs=[dict(text='Team '+i,price='+270',link=U)],est_odds='+270',win='44%',why='',steps=[]),**k)
FILES={'bonus_today.json':dict(day=day,until=day,note='n',footer='f',tokens=[tok('a',bet_from=dt.datetime.now(dt.timezone.utc).replace(year=2020).isoformat()),tok('gone',title='Token gone: bet before 12:00 AM',legs=[dict(text='Team gone',price='-110')]),tok('early',bet_from='2099-01-01T00:00:00Z',legs=[dict(text='Team early',price='-110')]),tok('b',legs=[dict(text='<b>x</b>',price='-110',link='javascript:alert(1)')])])}
with sync_playwright() as pw:
    s=run(pw,led,ck={}); p=s['p']
    pk=p.text_content('#nuVPicks'); check('on Picks when it is time','Team a' in pk); check('off Picks before bet_from','Team early' not in pk)
    p.click('[data-nu="nuVBonus"]'); p.wait_for_timeout(400); b=p.text_content('#nuBonusBody'); check('early pick off Bonuses','Team early' not in b and 'Team a' in b); check('past bet time off Bonuses','Team gone' not in b); key='bonus|'+day+'|a'; bx=lambda f:p.locator('#nuBonusBody [data-bonus-key="%s"][data-bonus-check="%s"]'%(key,f))
    check('make bet link',p.locator('#nuBonusBody a[href="'+U+'"]').count()==1); h=p.inner_html('#nuBonusBody'); check('no script link, text escaped','javascript:' not in h and '<b>x</b>' not in h)
    bx('placed_at').check(); p.wait_for_timeout(2600); check('tick stays, no popup',bx('placed_at').is_checked() and not p.evaluate("document.body.classList.contains('nu-open')"))
    g=[x[1]['checks'][key] for x in s['puts'] if 'bet_checks' in x[0] and key in x[1].get('checks',{})]; check('saved to GitHub',bool(g) and g[-1].get('placed_at') and g[-1].get('selection')=='Team a',g)
    bx('missing_at').check(); p.wait_for_timeout(300); check('never both',bx('missing_at').is_checked() and not bx('placed_at').is_checked()); bx('missing_at').uncheck(); bx('placed_at').check(); p.wait_for_timeout(200)
    p.click('[data-nu="nuVPicks"]'); p.wait_for_timeout(300); check('shows in the Open list (Dec 23 request)','Team a' in p.text_content('#nuLive')); p.click('[data-nu="nuVBonus"]'); p.wait_for_timeout(200); p.screenshot(path='/tmp/t/bonus.png',full_page=True)
    check('phone width fits',p.evaluate("document.documentElement.scrollWidth<=window.innerWidth+1")); check('no page errors',not s.get('err'),s.get('err')); s['b'].close()
print('FAILED',bad); sys.exit(1 if bad else 0)
