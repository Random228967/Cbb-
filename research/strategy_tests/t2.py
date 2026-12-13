import pandas as pd, numpy as np
rng=np.random.default_rng(2)
d=pd.read_csv('/tmp/od/research/espn_open_close.csv.gz')
d['date']=pd.to_datetime(d.day.astype(str)); d['m']=d.date.dt.month
d['season']=np.where(d.m>=8, d.date.dt.year, d.date.dt.year-1)
d['tot']=d.home_score+d.away_score; d['marg']=d.home_score-d.away_score
dec=lambda o: np.where(o>0,1+o/100,1+100/np.abs(o))
def roi(win, price):  # win: 1/0/nan(push)
    pr=np.where(np.isnan(price),-110,price); dc=dec(pr); m=~np.isnan(win)
    return (np.where(win[m]==1, dc[m]-1, -1)).mean(), m.sum()
print('games',len(d),'seasons',sorted(d.season.unique()))
# ---------- early-season totals (college) ----------
t=d.dropna(subset=['close_total']).copy()
t['under']=np.where(t.tot<t.close_total,1.0,np.where(t.tot>t.close_total,0.0,np.nan))
t['phase']=pd.cut((t.date-t.groupby('season').date.transform('min')).dt.days,[-1,20,40,70,400],labels=['first 3 wks','wk 4-6','wk 7-10','rest'])
print('\n[EARLY-SEASON TOTALS] under win% / ROI at close prices, by season phase, per season')
for s,x in t.groupby('season'):
    row=[]
    for ph,y in x.groupby('phase',observed=True):
        r,n=roi(y.under.values,y.close_under_price.values); row.append(f'{ph}: U {100*np.nanmean(y.under):.1f}% n={n}')
    print(' ',s,' | '.join(row))
for ph,y in t.groupby('phase',observed=True):
    ru,n=roi(y.under.values,y.close_under_price.values); ro,_=roi(1-y.under.values,y.close_over_price.values)
    print(f'  ALL {ph}: under {100*np.nanmean(y.under):.1f}% (n={n}) ROI under {100*ru:+.1f}% / over {100*ro:+.1f}%  mean(actual-close) {np.mean(y.tot-y.close_total):+.2f}')
# ---------- totals shaded upward: just under vs just over ----------
diff=t.tot-t.close_total
print('\n[TOTALS SHADED UP] within 1-4 pts of the close: just under %d vs just over %d; overall under %.2f%% (n=%d)'%(((diff<0)&(diff>=-4)).sum(),((diff>0)&(diff<=4)).sum(),100*np.nanmean(t.under),t.under.notna().sum()))
ru,n=roi(t.under.values,t.close_under_price.values); print('  blind unders at close: ROI %+.2f%% n=%d'%(100*ru,n))
# ---------- favorite-longshot on moneylines (close, DK/ESPN BET) ----------
m=d.dropna(subset=['close_ml_home','close_ml_away']).copy()
m=m[m.marg!=0]
rows=[]
for side in ['home','away']:
    pr=m[f'close_ml_{side}'].values; win=(m.marg>0) if side=='home' else (m.marg<0)
    rows.append(pd.DataFrame({'price':pr,'win':win.astype(float).values,'season':m.season.values}))
ml=pd.concat(rows); ml['dc']=dec(ml.price); ml['pnl']=np.where(ml.win==1,ml.dc-1,-1)
bins=[-100000,-1000,-400,-200,-130,130,200,400,1000,100000]
ml['b']=pd.cut(ml.price,bins)
print('\n[FAVORITE-LONGSHOT] college ML at close, ROI by price bucket (all seasons)')
for b,x in ml.groupby('b',observed=True): print(f'  {str(b):22} n={len(x):5d} win {100*x.win.mean():5.1f}% ROI {100*x.pnl.mean():+6.1f}%')
# ---------- win but don't cover (heavy favorites) ----------
s=d.dropna(subset=['close_spread']).copy()
s['fav_home']=s.close_spread<0; s['L']=s.close_spread.abs(); s['fm']=np.where(s.fav_home,s.marg,-s.marg)
H=s[s.L>=10]
wdnc=((H.fm>0)&(H.fm<H.L)).mean(); just_cover=((H.fm>H.L)&(H.fm<=2*H.L)).mean()
print('\n[WIN BUT NOT COVER] favorites of 10+: n=%d, win-not-cover %.1f%%, cover %.1f%%, lose %.1f%%'%(len(H),100*wdnc,100*(H.fm>H.L).mean(),100*(H.fm<0).mean()))
# just-miss vs just-cover symmetry: margin within 3 below vs 3 above the spread
jm=((H.fm>=H.L-3)&(H.fm<H.L)).sum(); jc=((H.fm>H.L)&(H.fm<=H.L+3)).sum(); print('  within 3 pts: just missed %d vs just covered %d'%(jm,jc))
# hedge: dog spread + fav ML at close prices
h=H.dropna(subset=['close_ml_home','close_ml_away']).copy()
favml=np.where(h.fav_home,h.close_ml_home,h.close_ml_away); dogsp=np.where(h.fav_home,h.close_away_spread_price,h.close_spread_price)
dogsp=np.where(np.isnan(dogsp),-110,dogsp)
fw=h.fm>0; dc_=h.fm<h.L; push=h.fm==h.L
pn=np.where(fw,dec(favml)-1,-1)+np.where(push,0,np.where(dc_,dec(dogsp)-1,-1))
print('  hedge (fav ML + dog spread, 1u each): n=%d ROI per 2u %+.2f%%'%(len(h),100*np.mean(pn)/2))
for se,x in h.assign(pn=pn).groupby('season'): print('   ',se,'n',len(x),'ROI %+.2f%%'%(100*x.pn.mean()/2))
# ---------- dogs ATS by size (college, close) ----------
s['dog_cover']=np.where(s.fm<s.L,1.0,np.where(s.fm>s.L,0.0,np.nan))
print('\n[COLLEGE SPREADS] underdog cover% at close by spread size')
for lo,hi in [(0,4),(4,8),(8,12),(12,18),(18,60)]:
    x=s[(s.L>=lo)&(s.L<hi)]; print(f'  {lo}-{hi}: n={x.dog_cover.notna().sum()} dog covers {100*np.nanmean(x.dog_cover):.1f}%')
