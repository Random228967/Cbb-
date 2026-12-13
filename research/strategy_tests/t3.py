import pandas as pd, numpy as np
d=pd.read_csv('/tmp/od/research/espn_open_close.csv.gz'); d['date']=pd.to_datetime(d.day.astype(str)); d['m']=d.date.dt.month
d['season']=np.where(d.m>=8,d.date.dt.year,d.date.dt.year-1); d['tot']=d.home_score+d.away_score
dec=lambda o: np.where(o>0,1+o/100,1+100/np.abs(o))
t=d.dropna(subset=['open_total','close_total']).copy()
t['days']=(t.date-t.groupby('season').date.transform('min')).dt.days
t['mv']=t.close_total-t.open_total
print('[EARLY TOTALS AT THE OPENER] n with open+close:',len(t))
for lab,x in [('first 3 wks',t[t.days<=20]),('after',t[t.days>20])]:
    u=np.where(x.tot<x.open_total,1.0,np.where(x.tot>x.open_total,0.0,np.nan))
    # bet the side the market later moved toward, at the open price (hindsight check of opener softness)
    print(f'  {lab}: n={len(x)} mean |close-open| {x.mv.abs().mean():.2f}, MAE open {np.mean(np.abs(x.tot-x.open_total)):.2f} vs close {np.mean(np.abs(x.tot-x.close_total)):.2f}, under vs open {100*np.nanmean(u):.1f}%')
    # does the move direction carry past the close? bet with move at close
    mvd=x[x.mv.abs()>=2]; w=np.where(np.sign(mvd.tot-mvd.close_total)==np.sign(mvd.mv),1.0,np.where(mvd.tot==mvd.close_total,np.nan,0.0))
    print(f'    after a 2+ pt move, the result keeps going the same way past the CLOSE {100*np.nanmean(w):.1f}% (n={np.sum(~np.isnan(w))})')
h=pd.read_pickle('/tmp/model/hist_cands.pkl'); h=h[(h.res!=0.5)&(h.lg=='basketball_ncaab')]
g=h[(h.ev>=.02)&(h.ev_cons>=.01)].sort_values('at').drop_duplicates(['gid','mk','side'])
ml=g[g.mk=='h2h']
print('\n[AGREE moneyline picks by price]')
for lo,hi in [(-10000,-150),(-150,150),(150,300),(300,10000)]:
    x=ml[(ml.price>lo)&(ml.price<=hi)]; print(f'  {lo}..{hi}: n={len(x)} win {100*x.res.mean():.0f}% ROI {100*x.pnl.mean():+.1f}% CLV {100*x.clv.mean():+.1f}%')
