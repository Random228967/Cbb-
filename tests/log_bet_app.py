# The app shows a one-tap bet once, joined to the bet ticked in the app. python tests/log_bet_app.py
import json,re,subprocess
src=open('index.html').read()
a=src.index("var NU_WORDS"); b=src.index("function nuRenderToday()")
js="""
const state={nuClear:{},nuReal:{bets:[]}},NU_TAB={fp:['Props'],bonus:['Bonus']},nuBookName=x=>({draftkings:'DraftKings',fanduel:'FanDuel'}[x]||x);let CK={},MY=[];const nuChecks=()=>CK,nuMyBets=()=>MY.map(x=>({...x}));
"""+src[a:b]+"""
import('%s/auto/bet_text.mjs').then(m=>{const now=Date.now(),d=new Date(now).toLocaleDateString('en-US',{timeZone:'America/New_York',month:'short',day:'numeric',year:'numeric'});
const t='My Activity\\nBetting Groups\\nUnder 7.5 | +104\\nTest Player Points O/U\\nOpen\\nWager: $15.00 | To Pay: $30.60\\nBet ID: DK639400000000000001\\nPlaced: '+d+', 12:01:00 AM';
const r=m.readScreen(t,now).bets;state.nuReal.bets=r;let n=nuDayBets().length;MY=[{key:'k',src:'fp',sel:'Test Player Under 7.5 points',game:'A @ B',start:new Date(now).toISOString(),book:'draftkings',price:104,stake:15,status:'OPEN',pnl:0}];
const j=nuDayBets();console.log(JSON.stringify({read:r.length,alone:n,joined:j.length,stake:j[0].stake,real:!!j[0].real}))})
"""%subprocess.getoutput('pwd')
o=subprocess.run(['node','-e',js],capture_output=True,text=True); print(o.stdout,o.stderr[-600:]); d=json.loads(o.stdout); assert d=={'read':1,'alone':1,'joined':1,'stake':15,'real':True}; print('PASSED')
