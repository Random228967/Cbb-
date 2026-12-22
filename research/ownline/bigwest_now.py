# Current Big West power ratings from ratings.py (score-only). Predicts a fake neutral round robin the day after the last game on file.
import pandas as pd, numpy as np, sys
from ratings import load_games, run
G=load_games(); BW=['UC Irvine','UC San Diego','UC Santa Barbara','UC Riverside','Cal Poly','Cal State Bakersfield','Cal State Fullerton','Cal State Northridge','Long Beach State','California Baptist','Utah Valley','Sacramento State']
nm={}
for h,n,a,m in zip(G.hid,G.home,G.aid,G.away): nm[h]=n; nm[a]=m
ids=[(next(i for i,n in nm.items() if n.startswith(b)),b) for b in BW]
last=G.day.max(); nx=(pd.Timestamp(last)+pd.Timedelta(days=1)).strftime('%Y%m%d'); allt=[]
S=G[G.season==2027]; D1=[i for i,c in pd.concat([S.hid,S.aid]).value_counts().items() if c>=5]
rows=[]; k=-1
for i,_ in ids:
    for j in D1:
        if i!=j: rows.append(dict(id=k,date=pd.Timestamp(nx,tz='UTC'),season=2027,neutral=True,conf=False,hid=i,aid=j,home='x',away='y',hs=70,as_=70,day=nx)); k-=1
R=run(pd.concat([G,pd.DataFrame(rows)],ignore_index=True)); F=R[R.id<0]
print('games through',last,'D1 teams',len(D1))
o=[]
for i,b in ids:
    g=S[(S.hid==i)|(S.aid==i)]; f=F[F.hid==i]; o.append((b,round(f.own_m.mean(),1),round(f.own_t.mean(),1),len(g)))
for x in sorted(o,key=lambda x:-x[1]): print(x)
