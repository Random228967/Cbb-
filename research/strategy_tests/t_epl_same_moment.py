# X1 follow-up: same-moment check. 3 Odds API historical EPL snapshots (Tue 17:00Z, Oct 27 / Nov 3 / Nov 24 2026; 30 credits):
# DK/FD/Fanatics 3-way prices vs Pinnacle no-vig AT THE SAME MOMENT; results from ESPN; CLV vs SBR other-books close median.
import json,gzip,re,numpy as np,pandas as pd
imp=lambda o: -o/(-o+100) if o<0 else 100/(o+100)
dec=lambda o: 1+100/-o if o<0 else 1+o/100
nv=lambda v: (lambda q:[x/sum(q) for x in q])([imp(x) for x in v[:3]])
S=[json.loads(l) for l in open('research/data/epl_oddsapi_snapshots_2026.jsonl')]
E=[json.loads(l) for l in open('research/data/epl_2026_espn_scores.jsonl') if 'FULL_TIME' in l]
def tok(s): return set(w for w in re.sub(r'[^a-z ]',' ',s.lower().replace('&','and')).split() if len(w)>3 and w not in ('city','united','town','hove','albion'))
def same(a,b): return bool(tok(a)&tok(b)) or a.lower()[:6]==b.lower()[:6]
SB=[json.loads(l) for l in gzip.open('/tmp/model/epl_2026_final.jsonl.gz','rt')] if __import__('os').path.exists('/tmp/model/epl_2026_final.jsonl.gz') else []
rows=[]; allp=[]
for ev in S:
    P=ev['P']
    if 'pinnacle' not in P or None in P['pinnacle'][:3]: continue
    pin=nv(P['pinnacle'])
    t=pd.Timestamp(ev['t'])
    m=[e for e in E if abs((pd.Timestamp(e['d'])-t).total_seconds())<3*3600 and same(e['h'],ev['h']) and same(e['a'],ev['a'])]
    res=None
    if len(m)==1: hs,as_=int(m[0]['hs']),int(m[0]['as']); res=0 if hs>as_ else 1 if hs==as_ else 2
    sb=[g for g in SB if abs((pd.Timestamp(g['start'])-t).total_seconds())<3*3600 and g['hs'] is not None and res is not None]
    for bk in ['draftkings','fanduel','fanatics']:
        if bk not in P or None in P[bk][:3]: continue
        oth=[nv(P[k]) for k in P if k not in (bk,'pinnacle','betonlineag','lowvig') and None not in P[k][:3]]
        for i in range(3):
            e=pin[i]*dec(P[bk][i])-1; c=(np.median([o[i] for o in oth])*dec(P[bk][i])-1) if len(oth)>=2 else None
            allp.append(e)
            if e>=0.02: rows.append(dict(snap=ev['snap'][:10],game=f"{ev['a']} @ {ev['h']}",book=bk,out=['home','draw','away'][i],price=P[bk][i],ev_pin=round(e,3),ev_cons=None if c is None else round(c,3),
                                       hrs=round((t-pd.Timestamp(ev['snap'])).total_seconds()/3600,1),win=None if res is None else int(res==i),pnl=None if res is None else ((dec(P[bk][i])-1) if res==i else -1)))
allp=np.array(allp); print('prices compared',len(allp),'mean edge vs Pinnacle %+.1f%%'%(100*allp.mean()),'>=2%:',(allp>=0.02).sum(),'>=4%:',(allp>=0.04).sum())
d=pd.DataFrame(rows); print(d.to_string())
if len(d):
    g=d.dropna(subset=['win']); print('graded',len(g),'wins',g.win.sum(),'pnl %+.2fu'%g.pnl.sum(),'| by book',g.groupby('book').pnl.agg(['count','sum']).to_dict())
