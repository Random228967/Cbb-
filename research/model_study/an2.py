import pandas as pd, numpy as np, warnings; warnings.filterwarnings('ignore')
from sklearn.linear_model import LogisticRegression
from sklearn.ensemble import HistGradientBoostingRegressor, HistGradientBoostingClassifier
df=pd.read_pickle('/tmp/model/cands.pkl')
df['season']=np.where(df.start.dt.month>=8, df.start.dt.year, df.start.dt.year-1)
df=df[df.res!=0.5].copy()
ss=df.groupby(['lg','season']).start.min().rename('s0'); df=df.join(ss,on=['lg','season']); df['dss']=(df.start-df.s0).dt.days
df['lp']=np.log(df.p/(1-df.p)); df['logit_imp']=np.log((1/df.dec)/(1-1/df.dec))
df['absline']=df.line.abs().fillna(0); df['tot']=np.where(df.mk=='t',df.line,0)
df['favl']=np.where(df.mk=='s',(df.line<0).astype(int),np.where(df.mk=='m',(df.price<0).astype(int),0))
df['homeov']=df.side.isin(['home','over']).astype(int)
df['hrs']=0
X=['ev','lp','logit_imp','gap','n','sd','hold','is_best','dss','absline','tot','favl','homeov']
cat=['lg','mk','book']
D=pd.get_dummies(df[cat]).astype(int); F=pd.concat([df[X],D],axis=1)
tr=df.season<=2024; te=df.season>=2025
print('train',tr.sum(),'test',te.sum())
# 1. calibration of consensus fair p (train)
for mk in ['s','t','m']:
    m=(df.mk==mk)
    lr=LogisticRegression(C=1e6).fit(df.loc[m,['lp']],df.loc[m,'res'])
    print(f'calibration {mk}: res ~ {lr.coef_[0][0]:.3f}*logit(p) + {lr.intercept_[0]:+.3f}   (1.0/0 = perfectly calibrated)')
# also with market implied as second feature: does the bet book's own price carry info beyond consensus?
lr=LogisticRegression(C=1e6).fit(df.loc[:,['lp','logit_imp']],df.res); print('res ~ logit(p) & logit(book implied):',lr.coef_.round(3),lr.intercept_.round(3))
def sel_report(name,score,mask_te,thresholds):
    t=df[mask_te].copy(); t['score']=score
    t=t.sort_values('score',ascending=False).drop_duplicates(['lg','gid','mk','side','start'])
    out=[]
    for th in thresholds:
        g=t[t.score>=th]; n=len(g)
        if n<30: continue
        se=g.pnl.std()/np.sqrt(n); out.append(f'  {name} >= {th}: n={n:5d} ROI {100*g.pnl.mean():6.2f}% ±{100*se:4.2f} CLV {100*g.clv.mean():5.2f}% beat {100*(g.clv>0).mean():3.0f}%')
    print('\n'.join(out))
print('\n== OUT OF SAMPLE (2025-26 + 2026-27 seasons) ==')
sel_report('baseline EV',df.loc[te,'ev'].values,te,[0.02,0.035,0.05,0.065,0.08])
# 2. logistic win model
lr=LogisticRegression(C=0.5,max_iter=3000).fit(F[tr],df.res[tr]); ph=lr.predict_proba(F[te])[:,1]
sel_report('logit EV',ph*df.dec[te].values-1,te,[0.0,0.02,0.035,0.05])
# 3. GBM classifier win
gb=HistGradientBoostingClassifier(max_depth=3,learning_rate=0.04,max_iter=300,min_samples_leaf=200,l2_regularization=1.0).fit(F[tr],df.res[tr]); pg=gb.predict_proba(F[te])[:,1]
sel_report('GBM-win EV',pg*df.dec[te].values-1,te,[0.0,0.02,0.035,0.05])
# 4. GBM regression on CLV (predict where market will move)
m=tr&df.clv.notna(); gr=HistGradientBoostingRegressor(max_depth=3,learning_rate=0.04,max_iter=300,min_samples_leaf=200).fit(F[m],df.clv[m]); pc=gr.predict(F[te])
sel_report('GBM-CLV',pc,te,[0.0,0.01,0.02,0.03,0.04])
# 5. blend: shrunk EV = 0.5*ev (calibration) + predicted clv
sel_report('blend',0.5*df.ev[te].values+0.5*pc,te,[0.01,0.02,0.03,0.04])
# 6. simple rule from bucket analysis: EV5+ and gap in 1-2.25 (spreads/totals) or ML w/ CLV-type
r=((df.ev>=.05)&(df.ev<.11)&(((df.mk!='m')&(df.gap>=1)&(df.gap<=2.25))|((df.mk=='m'))))
sel_report('rule gap1-2.25,EV5-11',np.where(r[te],1,0),te,[1])
r2=((df.ev>=.03)&(df.ev<.11)&(df.mk!='m')&(df.gap>=1)&(df.gap<=2.25))
sel_report('rule gap1-2.25,EV3-11 s/t',np.where(r2[te],1,0),te,[1])
r3=((df.ev>=.05)&(df.ev<.25))
sel_report('current EV5-25',np.where(r3[te],1,0),te,[1])
# importance via permutation on CLV model
from sklearn.inspection import permutation_importance
pi=permutation_importance(gr,F[te&df.clv.notna()],df.clv[te&df.clv.notna()],n_repeats=3,random_state=0)
print('CLV model importance:',sorted(zip(F.columns,pi.importances_mean.round(5)),key=lambda x:-x[1])[:8])
