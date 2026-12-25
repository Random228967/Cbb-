# Clears yesterday's finished bets off the "Your bets" card (user request, Dec 23 2026). Run by the nightly research: daily_status.py calls it.
# Writes your_bets.json only: bets dated up to "through" leave the card. Bets with no result yet are listed in "keep" and stay until the run after they settle. No record is changed. Use: python3 auto/clear_bets.py [push]
import json,sys,subprocess,datetime as dt
from zoneinfo import ZoneInfo
L=lambda f,d:(json.load(open(f)) if __import__('os').path.exists(f) else d)
def build(now,real,checks,ledgers):
    et=now.astimezone(ZoneInfo('America/New_York')); through=(et.date()-dt.timedelta(days=1)).isoformat(); old=(et.date()-dt.timedelta(days=4)).isoformat()
    keep=['real|'+b['date']+'|'+b['book']+'|'+b['selection'] for b in real if b.get('result') not in ('W','L') and str(b.get('detail') or '').lower().startswith('open') and b['date']>=old]
    done=lambda k:any(p.get('status') in('WIN','LOSS','PUSH','VOID') for p in ledgers(k))
    for k,c in checks.items():
        if c.get('placed_at') and c['placed_at'][:10]>=old and not done(k): keep.append(k)
    return dict(note='The Your bets card hides finished bets dated up to "through". "keep" had no result yet at that time.',through=through,keep=keep,cleared_at=now.strftime('%Y-%m-%dT%H:%M:%SZ'))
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
