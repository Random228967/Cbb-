import sys; sys.path.insert(0,'/tmp/rt')
from load import *
d=load('nfl'); d=d[d.close_total.notna()].copy(); d['un']=ou_under(d)
o=d[(d.indoor==False)&d.wind.notna()].copy()
m=o[(o.wind>=10)&(o.wind<15)]
print('[WIND 10-15 by season]'); [print('  ',s,rate(y.un,y.close_under_price)) for s,y in m.groupby('season')]
print('[WIND 10-15 by venue, top]'); print(m.groupby('city').un.agg(['mean','count']).sort_values('count',ascending=False).head(10).round(2).to_string())
w=o[o.wind>=10]; print('[WIND 10+ all] ',rate(w.un,w.close_under_price))
for s,y in w.groupby('season'): print('  ',s,rate(y.un,y.close_under_price))
# holdout style: discover 2018-2022, test 2023-2026
print('  2018-2022:',rate(w[w.season<=2022].un),' | 2023-2026:',rate(w[w.season>=2023].un))
pt=d[d.et.dt.hour>=20]; print('[PRIMETIME UNDERS] 2018-2022:',rate(pt[pt.season<=2022].un),'| 2023-2026:',rate(pt[pt.season>=2023].un))
# wind 10+ excluding primetime (overlap check)
w2=w[w.et.dt.hour<20]; print('[WIND 10+ excluding primetime]',rate(w2.un,w2.close_under_price))
# December-January only
w3=w[w.et.dt.month.isin([12,1])]; print('[WIND 10+ Dec-Jan]',rate(w3.un,w3.close_under_price))
print('avg closing total wind10+ %.1f vs calm %.1f; actual %.1f vs %.1f'%(w.close_total.mean(),o[o.wind<10].close_total.mean(),w.total.mean(),o[o.wind<10].total.mean()))
