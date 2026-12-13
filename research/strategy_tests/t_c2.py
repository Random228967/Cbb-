import sys; sys.path.insert(0,'/tmp/rt')
from load import *
from scipy.optimize import brentq
imp=lambda o: np.where(o<0,-o/(-o+100),100/(o+100))
def devig(ph,pa,method):
    s=ph+pa
    if method=='mult': return ph/s
    if method=='add': return ph-(s-1)/2
    if method=='power':
        k=brentq(lambda k: ph**k+pa**k-1,0.5,3); return ph**k
    if method=='shin':
        # Shin for 2 outcomes: p_i = (sqrt(z^2+4(1-z)*q_i^2/s)-z)/(2(1-z)), solve z so sum=1
        def f(z): return sum((np.sqrt(z*z+4*(1-z)*q*q/s)-z)/(2*(1-z)) for q in (ph,pa))-1
        try: z=brentq(f,0,0.4)
        except: z=0
        return (np.sqrt(z*z+4*(1-z)*ph*ph/s)-z)/(2*(1-z))
oc=pd.read_csv('/tmp/od/research/espn_open_close.csv.gz'); oc['margin']=oc.home_score-oc.away_score
sets={'NCAAB':oc,'NBA':load('nba'),'NFL':load('nfl'),'NHL':load('nhl'),'CFB':load('cfb')}
print('[B] DEVIG METHODS on closing moneylines (DraftKings/ESPN BET): log loss (lower = better) and calibration of big favorites')
for lg,d in sets.items():
    x=d.dropna(subset=['close_ml_home','close_ml_away']); x=x[x.margin!=0]
    ph=imp(x.close_ml_home.values.astype(float)); pa=imp(x.close_ml_away.values.astype(float)); y=(x.margin>0).values.astype(float)
    ok=(ph+pa>1)&(ph+pa<1.2); ph,pa,y=ph[ok],pa[ok],y[ok]
    res=[]
    for m in ['mult','add','power','shin']:
        p=np.array([devig(a,b,m) for a,b in zip(ph,pa)]); p=np.clip(p,1e-4,1-1e-4)
        ll=-np.mean(y*np.log(p)+(1-y)*np.log(1-p))
        fav=np.maximum(p,1-p)>0.8; won=np.where(p>0.5,y,1-y)
        res.append(f'{m}: {ll:.4f} (fav>80%: predicted {100*np.maximum(p,1-p)[fav].mean():.1f}% vs won {100*won[fav].mean():.1f}%)')
    print(f'  {lg} n={len(y)}: '+' | '.join(res))
