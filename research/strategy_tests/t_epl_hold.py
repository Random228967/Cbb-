# EPL X1 holdout (2026-27, Aug-Dec 2026): SBR per-book opens/closes + ESPN final scores (fetched Dec 14 via probe -> research/data/epl_2026_espn_scores.jsonl)
import gzip,json,glob,numpy as np,pandas as pd,re
E=[json.loads(l) for l in open('research/data/epl_2026_espn_scores.jsonl')]
E=[e for e in E if e['st']=='STATUS_FULL_TIME']
for e in E: e['t']=pd.Timestamp(e['d'])
AL={'tractor boys':'ipswich town','tigers':'hull city','forest':'nottingham forest'}
def tok(s):
    s=re.sub(r'[^a-z ]','',s.lower()).strip(); s=AL.get(s,s)
    return s.replace('afc ','').replace(' fc','').split()
def m(a,b):
    A,B=set(tok(a)),set(tok(b)); return bool(A&B-{'city','united','the'})
G={}
for f in sorted(glob.glob('/tmp/od/sbr2/english-premier-league/2026*.gz')):
    for l in gzip.open(f,'rt'):
        g=json.loads(l)
        if g['day']>='20260801': G[g['gid']]=g
out=[]
for g in G.values():
    t=pd.Timestamp(g['start']); c=[e for e in E if abs((e['t']-t).total_seconds())<=3*3600]
    hit=[e for e in c if (m(g['home'],e['h']) or not g['home'].strip() or len(tok(g['home']))<2) and (m(g['away'],e['a']) or not g['away'].strip() or len(tok(g['away']))<2) and (m(g['home'],e['h']) or m(g['away'],e['a']))]
    if len(hit)==1: g['hs'],g['as']=int(hit[0]['hs']),int(hit[0]['as']); g['status']='Final'; out.append(g)
print('matched',len(out),'of',len(G))
with gzip.open('/tmp/model/epl_2026_final.jsonl.gz','wt') as f:
    for g in out: f.write(json.dumps(g)+'\n')
