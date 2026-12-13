import pandas as pd, numpy as np
df=pd.read_pickle('/tmp/model/cands.pkl')
df['season']=np.where(df.start.dt.month>=8, df.start.dt.year, df.start.dt.year-1)
df=df[df.res!=0.5].copy()
# season start for each league-season
ss=df.groupby(['lg','season']).start.min().rename('s0'); df=df.join(ss,on=['lg','season'])
df['dss']=(df.start-df.s0).dt.days
def tab(g,name):
    n=len(g); roi=g.pnl.mean(); se=g.pnl.std()/np.sqrt(n) if n>1 else np.nan
    return f"{name:34s} n={n:6d} ROI {100*roi:6.2f}% ±{100*se:4.2f} t={roi/se if se else 0:5.2f} CLV {100*g.clv.mean():5.2f}% beat {100*(g.clv>0).mean():3.0f}% avgEV {100*g.ev.mean():4.1f}%"
# best book per game/market/side
best=df.sort_values('ev',ascending=False).drop_duplicates(['lg','gid','mk','side','start'])
print('== by EV bucket (best book) ==')
for lo,hi in [(0,.02),(.02,.035),(.035,.05),(.05,.065),(.065,.08),(.08,.11),(.11,.25)]:
    print(tab(best[(best.ev>=lo)&(best.ev<hi)],f'EV {lo:.3f}-{hi:.3f}'))
b5=best[(best.ev>=.05)&(best.ev<.25)]
print('== EV5+ splits ==')
for k in ['lg','mk','book']:
    for v,g in b5.groupby(k): print(tab(g,f'{k}={v}'))
for k,(bins) in {'gap':[-.1,.25,.75,1.25,2.25,10],'n':[0,5,6,7,8,20],'sd':[0,.01,.02,.03,.05,1],'hold':[-1,.035,.045,.055,1],'dss':[-1,14,30,60,100,300]}.items():
    for v,g in b5.groupby(pd.cut(b5[k],bins),observed=True): print(tab(g,f'{k} {v}'))
for v,g in b5.groupby('is_best'): print(tab(g,f'is_best={v}'))
b5f=b5.copy(); b5f['fav']=np.where(b5f.mk=='t', 'tot', np.where(b5f.price<0,'fav','dog'))
for v,g in b5f.groupby(['mk','fav']): print(tab(g,f'{v}'))
for v,g in b5.groupby('season'): print(tab(g,f'season {v}'))
