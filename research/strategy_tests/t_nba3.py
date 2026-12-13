import sys; sys.path.insert(0,'/tmp/rt')
from load import *
d=load('nba'); d=d[(d.stype==2)&d.close_total.notna()].copy(); d['un']=ou_under(d)
d['days']=(d.dt-d.groupby('season').dt.transform('min')).dt.days
print('[NBA EARLY-SEASON TOTALS]')
for lo,hi in [(0,21),(21,42),(42,400)]:
    y=d[(d.days>=lo)&(d.days<hi)]; print(f'  days {lo}-{hi}: over',rate(1-y.un,y.close_over_price),'| actual-close %+.2f'%np.mean(y.total-y.close_total))
    if lo==0:
        for s,z in y.groupby('season'): print('     ',s,'over',rate(1-z.un),'actual-close %+.1f'%np.mean(z.total-z.close_total))
