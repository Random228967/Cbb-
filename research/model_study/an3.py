import pandas as pd, numpy as np, warnings; warnings.filterwarnings('ignore')
from sklearn.linear_model import LogisticRegression
df=pd.read_pickle('/tmp/model/cands.pkl')
df['season']=np.where(df.start.dt.month>=8, df.start.dt.year, df.start.dt.year-1)
df=df[df.res!=0.5].copy(); df['lp']=np.log(df.p/(1-df.p)); df['li']=np.log((1/df.dec)/(1-1/df.dec))
def cal(m,name):
    g=df[m]
    if len(g)<200: return
    a=LogisticRegression(C=1e6).fit(g[['lp']],g.res); b=LogisticRegression(C=1e6).fit(g[['lp','li']],g.res)
    # "edge realisation": regress outcome on (p - implied) ; slope = share of computed edge that is real
    x=(g.p-1/g.dec).values; y=(g.res-1/g.dec).values; k=(x*y).sum()/(x*x).sum(); se=np.sqrt(((y-k*x)**2).sum()/(len(x)-1)/(x*x).sum())
    print(f'{name:34s} n={len(g):6d} slope {a.coef_[0][0]:.2f} | consensus vs book weight {b.coef_[0].round(2)} | share of edge real {k:.2f} ±{se:.2f}')
for lg in ['NCAAB','NBA','NHL']:
    for mk in ['s','t','m']:
        m=(df.lg==lg)&(df.mk==mk); cal(m,f'{lg} {mk}')
        if mk!='m':
            cal(m&(df.gap==0),f'{lg} {mk} gap0'); cal(m&(df.gap>0)&(df.gap<=1),f'{lg} {mk} gap0-1'); cal(m&(df.gap>1)&(df.gap<=2.25),f'{lg} {mk} gap1-2'); cal(m&(df.gap>2.25),f'{lg} {mk} gap>2')
for s in sorted(df.season.unique()): cal((df.season==s)&(df.lg=='NCAAB'),f'NCAAB season {s}')
for b in ['draftkings','fanduel','fanatics']: cal(df.book==b,f'book {b}')
