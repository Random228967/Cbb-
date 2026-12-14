# X5: NFL wind unders with archived FORECASTS (Open-Meteo historical-forecast f0 = same-day forecast; previous-runs p1/p2 = issued ~24/48 h earlier)
# vs actual (ERA5 archive, the original backtest). Data: research/data/nfl_wind_forecasts_2022_26.jsonl (fetched Dec 14 2026).
import sys,json; sys.path.insert(0,'.')
from load import *
F=pd.DataFrame([json.loads(l) for l in open('../data/nfl_wind_forecasts_2022_26.jsonl')]); F['id']=F.id.astype(str)
d=load('nfl'); d['id']=d.id.astype(str); d=d[(d.indoor!=True)&d.close_total.notna()].merge(F,on='id'); d['un']=ou_under(d)
print('games',len(d),'with p1',d.p1.notna().sum())
print('corr actual vs f0 %.2f, vs p1 %.2f'%(d[['wind','f0']].corr().iloc[0,1], d[['wind','p1']].dropna().corr().iloc[0,1]))
for lab,m in [('actual>=10',d.wind>=10),('forecast f0>=10',d.f0>=10),('f0 gust>=25',d.g0>=25),('f0>=10 or gust>=25 (live rule)',(d.f0>=10)|(d.g0>=25))]:
    x=d[m]; print(f'{lab:32s}',rate(x.un,x.close_under_price),'| by yr',{s:f'{y.un.mean()*100:.0f}%/{y.un.notna().sum()}' for s,y in x.groupby('season')})
e=d[d.p1.notna()]
print('--- 2024+ games with day-ahead forecasts:',len(e))
for lab,m in [('actual>=10',e.wind>=10),('f0>=10',e.f0>=10),('p1 (24h ahead)>=10',e.p1>=10),('p2 (48h ahead)>=10',e.p2>=10),('p1>=10 & f0>=10',(e.p1>=10)&(e.f0>=10)),('p1>=10 & f0<10',(e.p1>=10)&(e.f0<10)),('f0>=10 & p1<10',(e.f0>=10)&(e.p1<10))]:
    x=e[m]; print(f'{lab:32s}',rate(x.un,x.close_under_price))
for lo,hi in [(0,6),(6,10),(10,14),(14,99)]:
    x=d[(d.f0>=lo)&(d.f0<hi)]; print(f'f0 {lo}-{hi}',rate(x.un,x.close_under_price),'tot-close %+.1f'%(x.total-x.close_total).mean())
