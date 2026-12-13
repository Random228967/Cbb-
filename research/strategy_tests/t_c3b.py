import pandas as pd, numpy as np
from scipy.optimize import brentq
from sklearn.linear_model import LogisticRegression
h=pd.read_pickle('/tmp/model/hist_cands.pkl'); h=h[h.res!=0.5].copy()
h['day']=h['at'].dt.tz_convert('America/New_York').dt.date
nc=h[h.lg=='basketball_ncaab']
def agree(d,evcol='ev'): return d[(d[evcol]>=.02)&(d.ev_cons>=.01)].sort_values('at').drop_duplicates(['gid','mk','side'])
def rep(lab,g): print(f'  {lab}: n={len(g)} ROI {100*g.pnl.mean():+.1f}% | train {100*g[g.season=="train"].pnl.mean():+.1f}% (n={(g.season=="train").sum()}) holdout {100*g[g.season=="holdout"].pnl.mean():+.1f}% (n={(g.season=="holdout").sum()})')
# ---- C. Benter blend: Pinnacle + US consensus ----
print('\n[C] BENTER BLEND (logit of Pinnacle fair + logit of US-book consensus fair), fit on train, scored on holdout')
z=nc.dropna(subset=['ev_cons','P']).sort_values('at').drop_duplicates(['gid','mk','side']).copy()
z['Pc']=((z.ev_cons+1)/z.dec).clip(0.01,0.99); lg=lambda p: np.log(p/(1-p))
z['lp']=lg(z.P.clip(0.01,0.99)); z['lc']=lg(z.Pc)
tr,ho=z[z.season=='train'],z[z.season=='holdout']
mdl=LogisticRegression(C=1e6).fit(tr[['lp','lc']],tr.res); a,b=mdl.coef_[0]; c=mdl.intercept_[0]
print(f'  weights: Pinnacle {a:.2f}, US consensus {b:.2f}, intercept {c:+.3f} (fit on {len(tr)})')
for nm,col in [('Pinnacle alone',None),('blend',True)]:
    p=ho.P.clip(0.01,0.99) if col is None else mdl.predict_proba(ho[['lp','lc']])[:,1]
    ll=-np.mean(ho.res*np.log(p)+(1-ho.res)*np.log(1-p)); print(f'  holdout log loss {nm}: {ll:.4f}')
ho=ho.copy(); ho['pb']=mdl.predict_proba(ho[['lp','lc']])[:,1]; ho['evb']=ho.pb*ho.dec-1
for th in [.02,.04,.06]:
    g=ho[ho.evb>=th]; print(f'  holdout bets with blended edge >= {int(th*100)}%: n={len(g)} ROI {100*g.pnl.mean():+.1f}%')
g=agree(ho.assign(season='holdout')); print(f'  (AGREE rule on the same holdout rows: n={len(g)} ROI {100*g.pnl.mean():+.1f}%)')
# ---- D. calibration of estimated edges ----
ag=agree(nc)
print('\n[D] EDGE CALIBRATION: AGREE picks, estimated edge vs Pinnacle vs realized ROI')
for lo,hi in [(.02,.04),(.04,.06),(.06,.10),(.10,1)]:
    q=ag[(ag.ev>=lo)&(ag.ev<hi)]; print(f'  est. edge {int(lo*100)}-{int(hi*100)}%: n={len(q)} avg est {100*q.ev.mean():.1f}% realized {100*q.pnl.mean():+.1f}% CLV {100*q.clv.mean():+.1f}%')
sl=np.polyfit(ag.ev,ag.pnl,1)[0]; print(f'  slope of realized ROI on estimated edge: {sl:.2f} (1.0 = perfectly calibrated); CLV/edge ratio {ag.clv.mean()/ag.ev.mean():.2f}')
# ---- H. daily exposure under quarter-Kelly ----
print('\n[H] DAILY EXPOSURE (quarter-Kelly on 100u, edges halved for realism)')
ag=ag.copy(); f=((ag.P*ag.dec-1)/(ag.dec-1)).clip(lower=0); ag['k']=(0.25*f*100*0.5).clip(0.25,2)
dd=ag.groupby('day').agg(n=('k','size'),u=('k','sum'))
print(f'  bets/day median {dd.n.median():.0f}, max {dd.n.max()}; units staked/day median {dd.u.median():.1f}u, 90th pct {dd.u.quantile(.9):.1f}u, max {dd.u.max():.1f}u')
for r in [0.25,0.5]:
    st=(np.round(ag.k/r)*r).clip(lower=r); print(f'  rounding to {r}u steps: distinct stakes {sorted(st.unique())[:8]}')
