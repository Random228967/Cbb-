import sys; sys.path.insert(0,'/tmp/rt')
from load import *
d=load('nfl'); print('NFL games',len(d), d.groupby('season').size().to_dict(), 'with close spread',d.close_spread.notna().sum(),'with open',d.open_spread.notna().sum(),'with wind',d.wind.notna().sum())
d=d[d.close_spread.notna()].copy(); d['hc']=ats_home(d); d['un']=ou_under(d)
# ---- wind ----
o=d[(d.indoor==False)&d.wind.notna()&d.close_total.notna()]
print('\n[WIND] outdoor games with weather',len(o))
for lo,hi in [(0,10),(10,15),(15,20),(20,99)]:
    y=o[(o.wind>=lo)&(o.wind<hi)]
    uo=np.where(y.open_total.isna(),np.nan,np.where(y.total<y.open_total,1.0,np.where(y.total>y.open_total,0.0,np.nan)))
    print(f'  wind {lo}-{hi} mph: under vs CLOSE {rate(y.un,y.close_under_price)} | under vs OPEN {rate(uo)} | avg total move open->close {np.nanmean(y.close_total-y.open_total):+.2f}')
y=o[o.gust>=25]; print('  gusts 25+:',rate(y.un,y.close_under_price))
y=o[(o.wind>=10)&(o.wind<15)&(o.temp>=50)]; print('  moderate wind 10-15 & warm (50F+):',rate(y.un,y.close_under_price))
# ---- West Coast night ----
WC={'LAR','LAC','SF','SEA','LV','OAK'}; EC={'NE','NYJ','NYG','BUF','MIA','PHI','WSH','BAL','PIT','CLE','CIN','DET','IND','JAX','TB','ATL','CAR'}
d['etH']=d.et.dt.hour
rows=[]
for _,r in d.iterrows():
    h,a=r.home_abbr,r.away_abbr
    if (h in WC and a in EC) or (a in WC and h in EC):
        wc_home = h in WC; c=r.hc if wc_home else (1-r.hc if not np.isnan(r.hc) else np.nan)
        rows.append({'night':r.etH>=20,'cover':c,'season':r.season,'wc_home':wc_home})
w=pd.DataFrame(rows)
print('\n[WEST COAST vs EAST COAST] WC team ATS')
print('  night (8 PM ET+):',rate(w[w.night].cover),' | day:',rate(w[~w.night].cover))
print('  night, WC at home:',rate(w[w.night&w.wc_home].cover),' | night, WC away:',rate(w[w.night&~w.wc_home].cover))
# ---- popular teams on Sundays (fade) ----
POP={'DAL','GB','PIT','KC','SF','PHI'}
d['dow']=d.et.dt.dayofweek
rows=[]
for _,r in d[d.stype==2].iterrows():
    for s in ['home','away']:
        if r[f'{s}_abbr'] in POP and not ({r.home_abbr,r.away_abbr}<=POP):
            fade = (1-r.hc) if s=='home' else r.hc
            rows.append({'sun':r.dow==6,'fade':fade,'season':r.season,'team':r[f'{s}_abbr']})
p=pd.DataFrame(rows)
print('\n[POPULAR TEAMS] fade DAL/GB/PIT/KC/SF/PHI ATS: Sundays',rate(p[p.sun].fade),'| other days',rate(p[~p.sun].fade))
for t,y in p[p.sun].groupby('team'): print('   ',t,rate(y.fade))
# ---- recency: after a blowout win/loss ----
reg=d[d.stype==2].sort_values('dt')
last={}; rr=[]
for _,r in reg.iterrows():
    for s,o in [('home','away'),('away','home')]:
        t=r[f'{s}_abbr']; prev=last.get((r.season,t))
        cov = r.hc if s=='home' else (1-r.hc if not np.isnan(r.hc) else np.nan)
        if prev is not None: rr.append({'prev':prev,'cover':cov})
    last[(r.season,r.home_abbr)]=r.margin; last[(r.season,r.away_abbr)]=-r.margin
rr=pd.DataFrame(rr)
print('\n[RECENCY] next-game ATS after: win by 21+',rate(rr[rr.prev>=21].cover),'| loss by 21+',rate(rr[rr.prev<=-21].cover))
# ---- favorites / dogs / home ----
print('\n[NFL BASICS] home ATS',rate(d.hc),'| home dogs',rate(d[d.close_spread>0].hc),'| dogs 7+',rate(np.where(d.close_spread<=-7,1-d.hc,np.where(d.close_spread>=7,d.hc,np.nan))))
print('  primetime (8 PM ET+) unders',rate(d[d.etH>=20].un,d[d.etH>=20].close_under_price),'| all unders',rate(d.un,d.close_under_price))
