import sys; sys.path.insert(0,'/tmp/rt')
from load import *
d=load('nba'); d=d[d.close_spread.notna()].copy(); d['hc']=ats_home(d); d['un']=ou_under(d)
print(d.notes[d.notes.str.contains('Cup|Season',case=False,na=False)].value_counts().head(12))
grp=d[d.notes.str.contains('Group',case=False,na=False)]
print('\n[NBA CUP GROUP GAMES] n',len(grp))
for s,y in grp.groupby('season'): print('  ',s,'under',rate(y.un,y.close_under_price),'| favorites ATS',rate(np.where(y.close_spread<0,y.hc,1-y.hc)))
print('  ALL group: under',rate(grp.un,grp.close_under_price),'| fav ATS',rate(np.where(grp.close_spread<0,grp.hc,1-grp.hc)))
# compare same-season non-Cup games in the same weeks (control)
lo,hi=grp.dt.min(),grp.dt.max()
ctrl=d[(d.stype==2)&(~d.id.isin(grp.id))&d.et.dt.month.isin([11,12])&(d.et.dt.day<=20)]
print('  control (other Nov-mid Dec games): under',rate(ctrl.un,ctrl.close_under_price))
last=grp.groupby('season').etday.transform('max'); fin=grp[grp.etday==last]
print('  FINAL group night:',sorted(set(map(str,fin.etday))),'favorites ATS',rate(np.where(fin.close_spread<0,fin.hc,1-fin.hc)),'| under',rate(fin.un))
bf=fin[fin.close_spread.abs()>=5]; print('  final night favorites of 5+:',rate(np.where(bf.close_spread<0,bf.hc,1-bf.hc)))
alt=d[(d.stype==2)&d.home_abbr.isin(['DEN','UTAH','UTA'])]
print('\n[ALTITUDE OVERS] by season:')
for s,y in alt.groupby('season'): print('  ',s,'over',rate(1-y.un,y.close_over_price))
print('  ALL over',rate(1-alt.un,alt.close_over_price))
for t,y in alt.groupby('home_abbr'): print('  ',t,'over',rate(1-y.un,y.close_over_price))
# ---- referees (out-of-sample by season) ----
r=d[(d.stype.isin([2,3]))&d.officials.notna()].copy()
r=r[r.officials.map(len)>=3]
print('\n[REFEREES] games with officials',len(r))
res=[]
for s in sorted(r.season.unique()):
    prior=r[r.season<s]; cur=r[r.season==s]
    if len(prior)<1000: continue
    ov={}; 
    for offs,u in zip(prior.officials,prior.un):
        if np.isnan(u): continue
        for o in offs: ov.setdefault(o,[]).append(1-u)
    stat={o:(np.mean(v),len(v)) for o,v in ov.items()}
    def crew(offs):
        v=[stat[o][0] for o in offs if o in stat and stat[o][1]>=60]
        return np.mean(v) if len(v)>=2 else np.nan
    cur=cur.assign(crew=cur.officials.map(crew)); res.append(cur)
R=pd.concat(res); R=R[R.crew.notna()]
R['q']=pd.qcut(R.crew,5,labels=['most unders','2','3','4','most overs'])
for q,y in R.groupby('q',observed=True): print(f'  crew prior over% quintile {q}: over',rate(1-y.un,y.close_over_price))
top=R[R.q=='most overs']; bot=R[R.q=='most unders']
print('  strategy: over in top crews + under in bottom crews:',rate(np.concatenate([1-top.un.values,bot.un.values]),np.concatenate([top.close_over_price.values,bot.close_under_price.values])))
# ---- tanking: team win% before the game from results ----
reg=d[d.stype==2].sort_values('dt').copy()
rec={}; hp=[];ap=[]; gp_h=[]
for _,x in reg.iterrows():
    for side in ['home','away']:
        k=(x.season,x[f'{side}_abbr']); w,l=rec.get(k,(0,0))
        (hp if side=='home' else ap).append(w/(w+l) if w+l>=20 else np.nan)
    hw=x.margin>0
    for side,won in [('home',hw),('away',not hw)]:
        k=(x.season,x[f'{side}_abbr']); w,l=rec.get(k,(0,0)); rec[k]=(w+won,l+(not won))
reg['hp']=hp; reg['ap']=ap
late=reg[reg.et.dt.month.isin([3,4])]
tk=[]
for _,x in late.iterrows():
    if x.hp<=0.33 and x.ap>0.45: tk.append({'season':x.season,'cover':x.hc})   # bet the tanking home team
    if x.ap<=0.33 and x.hp>0.45: tk.append({'season':x.season,'cover':1-x.hc if not np.isnan(x.hc) else np.nan})
tk=pd.DataFrame(tk)
print('\n[TANKING] Mar-Apr, bet teams at <=33% win rate vs teams above 45%: ATS',rate(tk.cover))
for s,y in tk.groupby('season'): print('  ',s,rate(y.cover))
# ---- recency: after a blowout ----
