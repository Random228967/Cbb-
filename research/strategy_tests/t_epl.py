# EPL 3-way: X1 AGREE-at-open vs other books, X2 draws, X3 price buckets. Data: odds-data sbr2/english-premier-league (per-book open xo / close xc).
import gzip,json,glob,numpy as np,collections,sys
OD=sys.argv[1] if len(sys.argv)>1 else '/tmp/od'
G={}
for f in sorted(glob.glob(f'{OD}/sbr2/english-premier-league/*.gz')):
    for l in gzip.open(f,'rt'):
        g=json.loads(l)
        if g['status']=='Final' and g.get('hs') is not None: G[g['gid']]=g
import os
if os.path.exists('/tmp/model/epl_2026_final.jsonl.gz'):   # 2026-27 holdout scores joined from ESPN (t_epl_hold.py)
    for l in gzip.open('/tmp/model/epl_2026_final.jsonl.gz','rt'):
        g=json.loads(l); G[g['gid']]=g
G=list(G.values()); print('finals',len(G))
imp=lambda o: -o/(-o+100) if o<0 else 100/(o+100)
dec=lambda o: 1+100/-o if o<0 else 1+o/100
MINE=['draftkings','fanduel','fanatics']
def nv(m):
    try: p=[imp(m['hp']),imp(m['dp']),imp(m['ap'])]
    except Exception: return None
    s=sum(p); return [x/s for x in p]
def season(day): y=int(day[:4]); m=int(day[4:6]); return y if m>=7 else y-1
rows=[]
for g in G:
    res=0 if g['hs']>g['as'] else 1 if g['hs']==g['as'] else 2
    B=g['books']
    for k in ['xo','xc']:
        pass
    for b in MINE:
        if b not in B: continue
        for when in ['xo','xc']:
            m=B[b].get(when)
            if not m or m.get('hp') is None: continue
            others=[nv(B[o][when]) for o in B if o!=b and o not in MINE and B[o].get(when) and nv(B[o][when])]
            oc=[nv(B[o]['xc']) for o in B if o!=b and B[o].get('xc') and nv(B[o]['xc'])]
            if len(others)<2 or len(oc)<2: continue
            med=np.median(others,axis=0); medc=np.median(oc,axis=0)
            for i,key in enumerate(['hp','dp','ap']):
                pr=m[key]
                if pr is None: continue
                rows.append(dict(season=season(g['day']),book=b,when=when,out=i,price=pr,edge=med[i]*dec(pr)-1,clv=medc[i]*dec(pr)-1,win=int(res==i),pnl=(dec(pr)-1) if res==i else -1,gid=g['gid']))
import pandas as pd
d=pd.DataFrame(rows); print(d.groupby(['season','when']).size())
def show(x,lab):
    if len(x)==0: print(lab,'n=0'); return
    se=x.pnl.std()/np.sqrt(len(x))
    print(f"{lab:40s} n={len(x):4d} ROI {x.pnl.mean()*100:+6.1f}% ±{1.645*se*100:4.1f}  CLV {x.clv.mean()*100:+5.2f}% pos {100*(x.clv>0).mean():3.0f}%  games {x.gid.nunique()}")
print('\nX1 AGREE at open (edge vs other books no-vig median), one bet per game/outcome (best of my books)')
o=d[d.when=='xo']
for thr in [0.01,0.02,0.03,0.05]:
    s=o[o.edge>=thr].sort_values('edge',ascending=False).drop_duplicates(['gid','out'])
    for lab,sub in [('train 24-25/25-26',s[s.season<2026]),('holdout 26-27',s[s.season==2026])]: show(sub,f' edge>={thr:.2f} {lab}')
print('  by outcome (edge>=0.03, all seasons):')
s=o[o.edge>=0.03].sort_values('edge',ascending=False).drop_duplicates(['gid','out'])
for i,n in enumerate(['home','draw','away']): show(s[s.out==i],f'   {n}')
for b in MINE: show(s[s.book==b],f'   {b}')
print('\nX2 draws at best US close')
c=d[d.when=='xc']
best=c.sort_values('price',ascending=False).drop_duplicates(['gid','out'])
for se_ in sorted(best.season.unique()): show(best[(best.out==1)&(best.season==se_)],f' draw season {se_}')
print('\nX3 buckets at best US close (all outcomes)')
best['imp']=best.price.map(imp)
for lo,hi in [(0,.2),(.2,.3),(.3,.4),(.4,.5),(.5,.6),(.6,.7),(.7,1)]:
    x=best[(best.imp>=lo)&(best.imp<hi)]
    show(x[x.season<2026],f' imp {lo:.1f}-{hi:.1f} train'); show(x[x.season==2026],f' imp {lo:.1f}-{hi:.1f} holdout')
print('\nX1 by season, edge>=0.03')
s=o[o.edge>=0.03].sort_values('edge',ascending=False).drop_duplicates(['gid','out'])
for se_ in sorted(s.season.unique()):
    show(s[s.season==se_],f' season {se_}')
    for b in MINE: show(s[(s.season==se_)&(s.book==b)],f'   {b}')
# Leakage check (after Gemini critique): reference = bet365's OPEN only (usually first EPL book to post), and the unselected baseline.
print('\nLeakage check: selection vs bet365 open only')
rows2=[]
for g in G:
    B=g['books']; res=0 if g['hs']>g['as'] else 1 if g['hs']==g['as'] else 2
    if 'bet365' not in B or not B['bet365'].get('xo') or not nv(B['bet365']['xo']): continue
    r=nv(B['bet365']['xo'])
    for b in MINE:
        m=(B.get(b) or {}).get('xo')
        if not m or m.get('hp') is None: continue
        oc=[nv(B[o]['xc']) for o in B if o!=b and B[o].get('xc') and nv(B[o]['xc'])]
        if len(oc)<2: continue
        medc=np.median(oc,axis=0)
        for i,key in enumerate(['hp','dp','ap']):
            pr=m[key]
            if pr is None: continue
            rows2.append(dict(season=season(g['day']),book=b,out=i,price=pr,edge=r[i]*dec(pr)-1,clv=medc[i]*dec(pr)-1,pnl=(dec(pr)-1) if res==i else -1,gid=g['gid']))
q=pd.DataFrame(rows2)
for b in MINE:
    show(q[q.book==b],f' {b} ALL opening prices (no selection)')
    show(q[(q.book==b)&(q.edge>=0.03)],f' {b} edge>=3% vs bet365 open')
print('\nX11 AGREE at CLOSE (vs other books close median)')
c=d[d.when=='xc']
s=c[c.edge>=0.03].sort_values('edge',ascending=False).drop_duplicates(['gid','out'])
for se_ in sorted(s.season.unique()):
    show(s[s.season==se_],f' season {se_}')
    for b in MINE: show(s[(s.season==se_)&(s.book==b)],f'   {b}')
