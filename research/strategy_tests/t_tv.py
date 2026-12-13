import sys; sys.path.insert(0,'/tmp/rt')
from load import *
import re
tv=load('ncaab')[['id','tv','notes','day']].copy(); tv['id']=tv.id.astype(str)
oc=pd.read_csv('/tmp/od/research/espn_open_close.csv.gz'); oc['id']=oc.id.astype(str)
d=oc.merge(tv[['id','tv']],on='id',how='inner')
A={'ABC','CBS','FOX','NBC','ESPN','ESPN2','TNT','TBS','TRUTV','FS1'}; B={'ESPNU','CBSSN','BTN','SECN','ACCN','ESPNEWS','PEACOCK','FS2','BIG TEN NETWORK','SEC NETWORK','ACC NETWORK','CBS SPORTS NETWORK'}
def tier(s):
    names={x.split(':',1)[-1].strip().upper() for x in str(s).split('|') if ':' in x}
    names={n for n in names if n}
    if names & A: return 'A national TV'
    if names & B: return 'B conference/cable'
    return 'C streaming or none'
d['tier']=d.tv.map(tier)
d['marg']=d.home_score-d.away_score; d['tot']=d.home_score+d.away_score
print('matched games',len(d)); print(d.tier.value_counts().to_dict())
print('\n[SOFTNESS] by TV tier: closing-line error and open->close movement (lower error = sharper line)')
for t,y in d.groupby('tier'):
    se=np.abs(y.marg+y.close_spread).mean(); te=np.abs(y.tot-y.close_total).mean()
    mv=np.abs(y.close_spread-y.open_spread).mean(); tmv=np.abs(y.close_total-y.open_total).mean()
    ose=np.abs(y.marg+y.open_spread).mean()
    print(f'  {t:20} n={len(y):5d} spread error close {se:.2f} (open {ose:.2f}) | total error {te:.2f} | spread move {mv:.2f} | total move {tmv:.2f}')
d['un']=np.where(d.close_total.isna(),np.nan,np.where(d.tot<d.close_total,1.0,np.where(d.tot>d.close_total,0.0,np.nan)))
for t,y in d.groupby('tier'): print(f'  {t}: unders',rate(y.un,y.close_under_price))
# --- Deep Edge AGREE backtest picks by tier ---
h=pd.read_pickle('/tmp/model/hist_cands.pkl'); h=h[(h.res!=0.5)&(h.lg=='basketball_ncaab')]
g=h[(h.ev>=.02)&(h.ev_cons>=.01)].sort_values('at').drop_duplicates(['gid','mk','side']).copy()
nm=lambda s: re.sub(r'[^a-z]','',str(s).lower())
tvall=load('ncaab'); tvall['k']=tvall.home_name.map(nm)+'|'+tvall.away_name.map(nm)
tvall['tier']=tvall.tv.map(tier); tvall['d']=tvall.dt.dt.date
idx={}
for _,r in tvall.iterrows(): idx.setdefault(r.k,[]).append((r.d,r.tier))
def find(r):
    k=nm(r.home)+'|'+nm(r.away); dd=r.start.date()
    for (d0,t) in idx.get(k,[]):
        if abs((d0-dd).days)<=1: return t
    return None
g['tier']=g.apply(find,axis=1)
print('\n[AGREE BACKTEST PICKS by TV tier] matched',g.tier.notna().sum(),'of',len(g))
for t,y in g.groupby('tier'): print(f'  {t}: n={len(y)} ROI {100*y.pnl.mean():+.1f}% CLV {100*y.clv.mean():+.2f}%')
