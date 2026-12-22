import sys; sys.path.insert(0,'research/strategy_tests')
import numpy as np, pandas as pd
from load import load, dec
edges=[-1e9,-2000,-1000,-500,-300,-200,-150,-100]
for sp,cut in(('ncaab',2026),('nba',2026),('nhl',2026),('nfl',2025),('cfb',2025)):
    d=load(sp); d=d[d.stype.isin([2,3])]
    for w in('open','close'):
        R=[]
        for s,o in(('home','away'),('away','home')):
            c=f'{w}_ml_{s}'; q=f'{w}_ml_{o}'
            if c not in d: continue
            x=d[[c,q,'margin','season','day']].dropna(); x.columns=['ml','opp','m','season','day']; x['win']=(x.m>0)==(s=='home'); x=x[x.m!=0]; R.append(x)
        if not R: continue
        x=pd.concat(R); x=x[(x.ml<=-100)&(x.ml>-20000)&(x.opp.abs()>=100)]; x['h']=1/dec(x.ml)+1/dec(x.opp)-1; x=x[(x.h>0)&(x.h<.12)]
        x['pnl']=np.where(x.win,dec(x.ml)-1,-1.); x['p']=(1/dec(x.ml))/(1+x.h); x['b']=pd.cut(x.ml,edges); x['sp']=np.where(x.season<cut,'train','hold')
        print(f'\n{sp} {w} n={len(x)} seasons {sorted(x.season.unique())}')
        for b,g in x.groupby('b',observed=True):
            print(f'  {str(b):20}',' | '.join(f"{k}: n={len(h):5} win {h.win.mean():.3f} (fair {h.p.mean():.3f}) ROI {100*h.pnl.mean():+5.1f}% ±{164.5*h.pnl.std()/len(h)**.5:.1f}" for k,h in g.groupby('sp') if len(h)>20))
