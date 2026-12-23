#!/usr/bin/env python3
"""Scorekeeper for the Claude vs Gemini idea contest. Append-only log: research/contest/log.json. Rules: RULES.md.
  add <claude|gemini> <id> "<title>"                       log an idea (status queued)
  predict <idea id> <claude|gemini> <0-100>                chance the idea passes its first test (before the result; cannot be changed)
  score <claude|gemini> <first_test|paper_pass|flaw|repeat|false_claim> <idea id> "<evidence: file, section or link>"
  result <idea id> <pass|fail|waiting|dropped> "<n, CLV, log loss, tally>"
  brief | board                                            text for the prompts | the scoreboard
"""
import json,sys,os,datetime as D
F=os.environ.get('CONTEST_LOG') or os.path.join(os.path.dirname(os.path.abspath(__file__)),'log.json')
PTS=dict(paper_pass=10,first_test=3,flaw=2,repeat=-1,false_claim=-2); WHO=('claude','gemini')
L=json.load(open(F)) if os.path.exists(F) else dict(schema='contest_v1',started='2026-12-24',ideas={},events=[])
now=D.datetime.now(D.timezone.utc); day=now.strftime('%Y-%m-%d')
def die(m): sys.exit('REFUSED: '+m)
def save(): json.dump(L,open(F,'w'),indent=1)
def need(c,m):
    if not c: die(m)
def points(w): return sum(e['pts'] for e in L['events'] if e['who']==w)
def brier(w):
    v=[((i['pred'][w]/100)-(i['status']=='pass'))**2 for i in L['ideas'].values() if i['status'] in('pass','fail') and w in i['pred']]
    return (sum(v)/len(v),len(v)) if v else (None,0)
def slump(w):
    d=[e['day'] for e in L['events'] if e['who']==w and e['pts']>0]; last=max(d) if d else L['started']
    return (now.date()-D.date.fromisoformat(last)).days>=14
def board():
    o=[]
    for w in sorted(WHO,key=lambda w:(-points(w),brier(w)[0] if brier(w)[0] is not None else 9)):
        b,n=brier(w); I=[i for i in L['ideas'].values() if i['by']==w]
        o.append(f"{w}: {points(w)} pts | ideas {len(I)}, passed {sum(i['status']=='pass' for i in I)}, failed {sum(i['status']=='fail' for i in I)} | prediction Brier {'-' if b is None else format(b,'.3f')} (n={n})"+(' | SLUMP: must change sport, data source or method' if slump(w) else ''))
    return '\n'.join(o)
a=sys.argv[1:]; c=a[0] if a else 'board'
try:
    if c=='add':
        need(a[1] in WHO,'unknown player'); need(a[2] not in L['ideas'],'id already used'); L['ideas'][a[2]]=dict(by=a[1],title=a[3],day=day,status='queued',pred={},note=''); save()
    elif c=='predict':
        i=L['ideas'].get(a[1]); need(i,'unknown idea'); need(a[2] in WHO,'unknown player'); need(i['status'] in('queued','waiting'),'result already known'); need(a[2] not in i['pred'],'prediction already locked'); p=float(a[3]); need(0<=p<=100,'0-100 only'); i['pred'][a[2]]=p; save()
    elif c=='result':
        i=L['ideas'].get(a[1]); need(i,'unknown idea'); need(a[2] in('pass','fail','waiting','dropped'),'bad result'); need(i['status'] not in('pass','fail'),'result already final'); need(len(a[3].strip())>8,'evidence needed')
        need(a[2] not in('pass','fail') or len(i['pred'])==2,'both predictions must be locked first'); i.update(status=a[2],note=a[3],decided=day); save()
    elif c=='score':
        need(a[1] in WHO,'unknown player'); need(a[2] in PTS,'unknown event'); i=L['ideas'].get(a[3]); need(i,'unknown idea'); need(len(a[4].strip())>8,'evidence needed')
        need((i['by']!=a[1]) if a[2]=='flaw' else (i['by']==a[1]),'wrong player for this event'); need(a[2] not in('first_test','paper_pass') or i['status']=='pass','idea has not passed its first test')
        need(not any(e['idea']==a[3] and e['event']==a[2] and e['who']==a[1] for e in L['events']),'already scored'); L['events'].append(dict(day=day,who=a[1],event=a[2],pts=PTS[a[2]],idea=a[3],evidence=a[4])); save()
    elif c=='brief':
        print('SCOREBOARD\n'+board()); print('RECENT IDEAS')
        for k,i in list(L['ideas'].items())[-20:]: print(f"- {k} ({i['by']}) {i['title']}: {i['status']}. {i['note']}")
        sys.exit()
    elif c!='board': die('unknown command')
except (IndexError,ValueError): die('missing or bad arguments; see the top of contest.py')
print(board())
