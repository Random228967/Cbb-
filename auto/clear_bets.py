# Clears yesterday's finished bets off the "Open" list on Picks (user request, Dec 23 2026). Run by the nightly research: daily_status.py calls it.
# Writes your_bets.json only: bets dated up to "through" leave the list. Bets with no result yet are listed in "keep" and stay until the run after they settle. No record is changed. Use: python3 auto/clear_bets.py [push]
import json,re,sys,subprocess,datetime as dt
from zoneinfo import ZoneInfo
L=lambda f,d:(json.load(open(f)) if __import__('os').path.exists(f) else d)
# Dec 27 fix: Bonuses ticks have no ledger, so they never counted as finished and stayed on the card for 4 days. They are finished once his uploaded results hold the same bet, settled.
# same_bet = the app's own matching (index.html nuSameBet), plus the book named in the boost's title. Keep the two in step.
WORDS=set('over under the win points pts point total totals live rebounds assists threes sgp sgpx parlay and moneyline to vs'.split())
tok=lambda t:[w for w in re.sub(r'[^a-z0-9.]+',' ',str(t or '').lower()).split() if len(w)>2 and re.search('[a-z]',w) and w not in WORDS]
def share(a,b): A,B=tok(a),tok(b); return sum(w in B for w in A)/min(len(A),len(B)) if A and B else None
def same_bet(c,b):
    sel=c.get('selection') or c.get('title') or ''; ou=lambda t:re.findall(r'\b(Over|Under)\b',t); num=lambda t:[float(x) for x in re.findall(r'\d+(?:\.\d+)?',t)]
    bk=[x for x in('draftkings','fanduel','fanatics') if str(c.get('title') or '').lower().startswith(x)]
    if bk and bk[0]!=b['book'].lower() or ou(sel)!=ou(b['selection']): return 0
    A,C=num(sel),num(b['selection'])
    if A and C and not any(abs(v-w)<=3 for v in A for w in C): return 0
    own,al=share(sel,b['selection']),share(sel+' '+(c.get('game') or ''),b['selection']+' '+(b.get('matchup') or ''))
    return 0 if own==0 or not (al or 0)>=.5 else al+(A==C)
def bonus_done(real,checks):   # each uploaded row settles at most one tick
    D=dt.date.fromisoformat; out=set(); T=[(k,c) for k,c in checks.items() if k.startswith('bonus|') and c.get('placed_at')]
    for b in real:
        if b.get('result') not in('W','L') and str(b.get('detail') or '').lower().startswith('open'): continue
        best=max(((same_bet(c,b),k) for k,c in T if k not in out and 0<=(D(k.split('|')[1])-D(b['date'])).days<=2),default=(0,''))
        if best[0]>0: out.add(best[1])
    return out
def build(now,real,checks,ledgers):
    et=now.astimezone(ZoneInfo('America/New_York')); through=(et.date()-dt.timedelta(days=1)).isoformat(); old=(et.date()-dt.timedelta(days=4)).isoformat()
    keep=['real|'+b['date']+'|'+b['book']+'|'+b['selection'] for b in real if b.get('result') not in ('W','L') and str(b.get('detail') or '').lower().startswith('open') and b['date']>=old]
    bd=bonus_done([b for b in real if b.get('date','')>=(et.date()-dt.timedelta(days=7)).isoformat()],checks)
    done=lambda k:k in bd or any(p.get('status') in('WIN','LOSS','PUSH','VOID') for p in ledgers(k))
    for k,c in checks.items():
        if c.get('placed_at') and c['placed_at'][:10]>=old and not done(k): keep.append(k)
    return dict(note='The Open list on Picks hides finished bets dated up to "through". "keep" had no result yet at that time.',through=through,keep=keep,cleared_at=now.strftime('%Y-%m-%dT%H:%M:%SZ'))
def ledgers(k):
    s,i=k.split('|',1)
    if s=='ev': return [p for f in('ev_ledger.json','ev_pin_ledger.json','live_tests_ledger.json') for p in L(f,{}).get('picks',[]) if str(p.get('pick_id'))==i or str(p.get('pick_id','')).replace('evp_','',1).replace('ev_','',1)==i]
    if s=='fp': return [p for p in L('fp_ledger.json',{}).get('picks',[]) if '|'.join(str(p.get(x)) for x in('event_id','player','side','line','mk'))==i]
    f={'argon':'argon_ledger.json','morning':'morning_ledger.json','night':'night_ledger.json','early':'early_ledger.json'}.get(s); return [p for p in L(f,{}).get('picks',[]) if p.get('id')==i] if f else []
if __name__=='__main__':
    sh=lambda c:subprocess.run(c,shell=True,capture_output=True,text=True); push=len(sys.argv)>1
    if push: sh('git pull -q --rebase --autostash')
    D=build(dt.datetime.now(dt.timezone.utc),L('real_bets.json',{}).get('bets',[]),L('bet_checks.json',{}).get('checks',{}),ledgers)
    if L('your_bets.json',{}).get('through')==D['through']: print('Your bets: already cleared through',D['through']); sys.exit()
    json.dump(D,open('your_bets.json','w'),indent=1); print('Your bets: cleared through',D['through'],'| still waiting for a result:',D['keep'])
    if push:
        for _ in range(5):
            r=sh('git add your_bets.json && (git diff --cached --quiet -- your_bets.json || git -c user.name=Claude -c user.email=noreply@anthropic.com commit -qm "Your bets: cleared for the new day" -- your_bets.json); git pull -q --rebase --autostash && git push -q origin HEAD:main')
            if r.returncode==0: print('saved'); break
        else: print('NOT SAVED, push your_bets.json by hand:',r.stderr[-200:])
