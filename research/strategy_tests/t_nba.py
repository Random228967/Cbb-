import sys; sys.path.insert(0,'/tmp/rt')
from load import *
d=load('nba'); d=d[d.close_spread.notna()].copy()
d['hc']=ats_home(d); d['un']=ou_under(d)
print('NBA games with close spread:',len(d), d.season.value_counts().sort_index().to_dict())
# ----- rest / travel -----
TZ={'BOS':-5,'BKN':-5,'NY':-5,'PHI':-5,'TOR':-5,'CLE':-5,'DET':-5,'IND':-5,'CHI':-6,'MIL':-6,'ATL':-5,'CHA':-5,'MIA':-5,'ORL':-5,'WSH':-5,'DEN':-7,'MIN':-6,'OKC':-6,'POR':-8,'UTAH':-7,'UTA':-7,'GS':-8,'LAC':-8,'LAL':-8,'PHX':-7,'SAC':-8,'DAL':-6,'HOU':-6,'MEM':-6,'NO':-6,'SA':-6}
games=[]
for _,r in d.iterrows():
    for side,opp in [('home','away'),('away','home')]:
        games.append({'id':r.id,'team':r[f'{side}_abbr'],'day':pd.Timestamp(r.etday),'venue_tz':TZ.get(r.home_abbr),'season':r.season})
g=pd.DataFrame(games).sort_values(['team','day'])
g['prev_day']=g.groupby(['team','season']).day.shift(); g['prev_tz']=g.groupby(['team','season']).venue_tz.shift()
g['rest']=(g.day-g.prev_day).dt.days; g['east']=(g.venue_tz-g.prev_tz)
key=g.set_index(['id','team'])
d['h_rest']=[key.loc[(i,t),'rest'] for i,t in zip(d.id,d.home_abbr)]; d['a_rest']=[key.loc[(i,t),'rest'] for i,t in zip(d.id,d.away_abbr)]
d['h_east']=[key.loc[(i,t),'east'] for i,t in zip(d.id,d.home_abbr)]
reg=d[d.stype==2]
print('\n[REST/TRAVEL] (home ATS cover %, close line)')
x=reg[(reg.h_rest==1)&(reg.a_rest.isin([2,3]))]; print('  home on B2B vs visitor with 1-2 days rest:',rate(x.hc))
print('    ...and home flew east into this game:',rate(x[x.h_east>0].hc))
x=reg[(reg.a_rest==1)&(reg.h_rest>=2)]; print('  visitor on B2B vs rested home (bet home):',rate(x.hc))
x=reg[(reg.h_rest==1)&(reg.a_rest==1)]; print('  both on B2B, under:',rate(x.un))
for lo,hi,lab in [(-9,-1,'home less rested'),(0,0,'equal'),(1,9,'home more rested')]:
    rd=reg.h_rest-reg.a_rest; y=reg[(rd>=lo)&(rd<=hi)]; print(f'  rest diff {lab}: home ATS',rate(y.hc))
by=[]
for s,y in reg[(reg.h_rest==1)&(reg.a_rest.isin([2,3]))].groupby('season'): by.append(f'{s}: {np.nanmean(y.hc)*100:.0f}% n={y.hc.notna().sum()}')
print('   by season (home B2B vs rested):',' | '.join(by))
# ----- altitude -----
alt=reg[reg.home_abbr.isin(['DEN','UTAH','UTA'])]
print('\n[ALTITUDE] games at DEN/UTA: home ATS',rate(alt.hc),'| under',rate(alt.un))
print('  visitor on B2B at altitude: home ATS',rate(alt[alt.a_rest==1].hc))
# ----- high totals tail -----
reg=reg.copy(); reg['pct']=reg.groupby('season').close_total.rank(pct=True)
print('\n[TOTALS TAIL] under rate by closing-total percentile (within season)')
for lo,hi in [(0,.05),(.05,.25),(.25,.75),(.75,.95),(.95,1.01)]:
    y=reg[(reg.pct>lo)&(reg.pct<=hi)]; print(f'  {lo:.2f}-{hi:.2f}: under',rate(y.un, y.close_under_price),' over',rate(1-y.un, y.close_over_price))
print('  all regular-season unders:',rate(reg.un,reg.close_under_price))
# ----- NBA Cup -----
cup=d[d.notes.str.contains('Cup|In-Season',case=False,na=False)]
grp=cup[cup.stype==2]
print('\n[NBA CUP] group-stage games',len(grp),'by season',grp.season.value_counts().sort_index().to_dict())
fav_cover=np.where(grp.close_spread<0,grp.hc,1-grp.hc)
print('  favorites ATS in group games:',rate(fav_cover),' | over:',rate(1-grp.un))
last=grp.groupby('season').etday.transform('max'); fin=grp[grp.etday==last]
fc=np.where(fin.close_spread<0,fin.hc,1-fin.hc)
print('  FINAL group night: favorites ATS',rate(fc),' | over',rate(1-fin.un), '| nights:',sorted(set(map(str,fin.etday))))
# big favorites on the final night (run up score)
bf=fin[fin.close_spread.abs()>=6]; print('  final night favorites of 6+:',rate(np.where(bf.close_spread<0,bf.hc,1-bf.hc)))
# ----- dynasty playoff underdogs -----
po=d[d.stype==3].dropna(subset=['close_ml_home','close_ml_away']).copy()
DYN={'GS','LAL','BOS','MIA'}
rows=[]
for _,r in po.iterrows():
    for s,o in [('home','away'),('away','home')]:
        if r[f'{s}_abbr'] in DYN and r[f'close_ml_{s}']>0:   # dynasty is the underdog -> bet the opponent ML
            win= (r.margin<0) if s=='home' else (r.margin>0)
            rows.append({'season':r.season,'team':r[f'{s}_abbr'],'win':float(win),'price':r[f'close_ml_{o}']})
dy=pd.DataFrame(rows)
print('\n[PLAYOFF DYNASTY UNDERDOGS] bet the favorite against GS/LAL/BOS/MIA when they are underdogs:',rate(dy.win,dy.price) if len(dy) else 'none', dy.groupby('team').size().to_dict() if len(dy) else '')
# ----- tanking -----
reg=reg.copy(); reg['month']=reg.et.dt.month
def wl(rec):
    try: w,l=map(int,str(rec).split('-')[:2]); return w/(w+l)
    except: return np.nan
# records in feed are AFTER the game; approximate pre-game with post-game record
d2=load('nba'); d2=d2.set_index('id')
reg['h_pct']=[wl(d2.loc[i,'home_abbr'] and None) for i in reg.id] if False else np.nan
