# X4 NCAAB long layoffs -> unders? (pre-registered 2026-12-14). Data: odds-data research/espn2/ncaab.
import sys; sys.path.insert(0,'.')
from load import *
d=load('ncaab')
long=pd.concat([d[['id','dt','home_id']].rename(columns={'home_id':'t'}),d[['id','dt','away_id']].rename(columns={'away_id':'t'})]).sort_values('dt')
long['prev']=long.groupby('t').dt.shift(); long['rest']=(long.dt-long.prev).dt.total_seconds()/86400
r=long.set_index(['id','t']).rest
d['hr']=[r.get((i,t),np.nan) for i,t in zip(d.id,d.home_id)]; d['ar']=[r.get((i,t),np.nan) for i,t in zip(d.id,d.away_id)]
e=pd.read_csv('/tmp/od/research/espn_open_close.csv.gz').drop_duplicates('id').set_index('id')
d['id']=d.id.astype(int)
for c in ['close_total','close_under_price','open_total']:
    d[c]=d[c].fillna(d.id.map(e[c]))
d.loc[d.hr>=60,'hr']=np.nan; d.loc[d.ar>=60,'ar']=np.nan   # first game of a season is not a layoff
d['un']=ou_under(d)
d=d[d.close_total.notna()&d.hr.notna()&d.ar.notna()]
tr=d[d.season<=2025]; ho=d[d.season>=2026]
print('base train',rate(tr.un,tr.close_under_price),'holdout',rate(ho.un,ho.close_under_price))
for lab,f in [('both 7+',lambda x:(x.hr>=7)&(x.ar>=7)),('both 10+',lambda x:(x.hr>=10)&(x.ar>=10)),('either 7+',lambda x:(x.hr>=7)|(x.ar>=7))]:
    a=tr[f(tr)]; b=ho[f(ho)]
    print(f'{lab:10s} train',rate(a.un,a.close_under_price),'| holdout',rate(b.un,b.close_under_price),'| tot-close train %+.2f hold %+.2f'%((a.total-a.close_total).mean(),(b.total-b.close_total).mean()))
# descriptive (not pre-registered): month of these
x=d[(d.hr>=7)&(d.ar>=7)]; print(x.et.dt.month.value_counts().to_dict())
