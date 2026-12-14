# X6 NHL puck line vs same-book moneyline (pre-registered 2026-12-14). Data: odds-data research/espn2/nhl (ESPN BET / DraftKings closes).
import sys; sys.path.insert(0,'.')
from load import *
from sklearn.linear_model import LogisticRegression
d=load('nhl'); d=d[(d.stype==2)&d.close_spread_price.notna()&d.close_away_spread_price.notna()&d.close_ml_home.notna()&d.close_ml_away.notna()].copy()
imp=lambda o: np.where(o<0,-o/(-o+100),100/(o+100))
ph=imp(d.close_ml_home.values); pa=imp(d.close_ml_away.values); d['pwh']=ph/(ph+pa)
# PL from the home side: close_spread = home line (-1.5 or +1.5)
d=d[d.close_spread.abs()==1.5]
d['fav_home']=d.close_spread<0
d['pfav']=np.where(d.fav_home,d.pwh,1-d.pwh)
d['fav_cover']=np.where(d.fav_home,d.margin>=2,d.margin<=-2).astype(float)
d['fav_pl_price']=np.where(d.fav_home,d.close_spread_price,d.close_away_spread_price)
d['dog_pl_price']=np.where(d.fav_home,d.close_away_spread_price,d.close_spread_price)
lg=lambda p: np.log(p/(1-p))
X=lambda x: np.c_[lg(x.pfav.clip(.3,.9)),x.fav_home.astype(float)]
tr=d[d.season<=2025]; ho=d[d.season>=2026]
m=LogisticRegression(C=1e6).fit(X(tr),tr.fav_cover)
for nm,x in [('train',tr),('holdout',ho)]:
    q=m.predict_proba(X(x))[:,1]
    pf=imp(x.fav_pl_price.values); pd_=imp(x.dog_pl_price.values); nvf=pf/(pf+pd_)
    print(nm,'n',len(x),'mean model',q.mean().round(3),'mean book nv',nvf.mean().round(3),'actual',x.fav_cover.mean().round(3))
    ef=q*dec(x.fav_pl_price)-1; ed=(1-q)*dec(x.dog_pl_price)-1
    for thr in [0.0,0.03,0.05]:
        s1=x[ef>=thr]; s2=x[ed>=thr]
        r1=np.where(s1.fav_cover==1,dec(s1.fav_pl_price)-1,-1); r2=np.where(s2.fav_cover==0,dec(s2.dog_pl_price)-1,-1)
        print(f'  thr {thr:.2f} fav -1.5: n={len(s1)} ROI {r1.mean()*100 if len(s1) else 0:+.1f}% | dog +1.5: n={len(s2)} ROI {r2.mean()*100 if len(s2) else 0:+.1f}%')
print('provider by season', d.groupby('season').provider.agg(lambda s:s.value_counts().to_dict()).to_dict())
