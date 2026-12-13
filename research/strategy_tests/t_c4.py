import sys, glob, json; sys.path.insert(0,'/tmp/rt')
from load import *
imp=lambda o: (-o/(-o+100)) if o<0 else 100/(o+100)
dec1=lambda o: 1+o/100 if o>0 else 1+100/-o
# ---- E. line shopping value across your 3 books ----
rows=[]
for sport in ['basketball_ncaab','basketball_nba']:
    for f in sorted(glob.glob(f'/tmp/od/oddsapi_hist/{sport}/*.json')):
        d=json.load(open(f))
        for s in d['snaps']:
            for g in s.get('data') or []:
                bk={b['key']:{m['key']:m for m in b['markets']} for b in g['bookmakers']}
                if 'pinnacle' not in bk: continue
                for mk in ['h2h','spreads','totals']:
                    pm=bk['pinnacle'].get(mk); 
                    if not pm or len(pm['outcomes'])!=2: continue
                    o1,o2=pm['outcomes']; q1,q2=imp(o1['price']),imp(o2['price']); fair={o1['name']:q1/(q1+q2),o2['name']:q2/(q1+q2)}
                    for side,o in [(o1['name'],o1),(o2['name'],o2)]:
                        evs={}
                        for b in ['draftkings','fanduel','fanatics']:
                            m=bk.get(b,{}).get(mk)
                            if not m: continue
                            oo=[x for x in m['outcomes'] if x['name']==side and x.get('point')==o.get('point')]
                            if oo: evs[b]=fair[side]*dec1(oo[0]['price'])-1
                        if len(evs)==3: rows.append({'sport':sport[-5:],'mk':mk,**evs})
E=pd.DataFrame(rows); E['best']=E[['draftkings','fanduel','fanatics']].max(axis=1); E['worst']=E[['draftkings','fanduel','fanatics']].min(axis=1)
print(f'[E] LINE SHOPPING: {len(E)} side-snapshots where all 3 of your books had Pinnacle\'s exact line')
for (sp,mk),x in E.groupby(['sport','mk']):
    print(f'  {sp} {mk:8}: avg edge DK {100*x.draftkings.mean():+.2f}% FD {100*x.fanduel.mean():+.2f}% Fanatics {100*x.fanatics.mean():+.2f}% | best of 3 {100*x.best.mean():+.2f}% | best beats worst by 2%+ in {100*((x.best-x.worst)>=.02).mean():.0f}%')
print(f'  ALL: best-of-3 vs DraftKings-only gains {100*(E.best-E.draftkings).mean():.2f} pts of edge per bet; vs average single book {100*(E.best-E[["draftkings","fanduel","fanatics"]].mean(axis=1)).mean():.2f} pts')
# ---- C2. Elo vs the market (Benter-style blend), walk-forward ----
from sklearn.linear_model import LogisticRegression
def elo_test(lg,d,K,HFA):
    d=d.dropna(subset=['close_ml_home','close_ml_away']).sort_values('dt').copy(); d=d[d.margin!=0]
    R={}; pe=[]
    for _,x in d.iterrows():
        h,a=x.home_abbr if 'home_abbr' in x else x.home, x.away_abbr if 'away_abbr' in x else x.away
        rh,ra=R.get(h,1500),R.get(a,1500); e=1/(1+10**(-(rh+HFA-ra)/400)); pe.append(e)
        s=1.0 if x.margin>0 else 0.0; mov=np.log(abs(x.margin)+1)
        R[h]=rh+K*mov*(s-e); R[a]=ra-K*mov*(s-e)
    d['pe']=pe; q1=d.close_ml_home.map(imp); q2=d.close_ml_away.map(imp); d['pm']=q1/(q1+q2); d['y']=(d.margin>0).astype(float)
    d=d[(d.pm>0.02)&(d.pm<0.98)]; lgt=lambda p: np.log(p/(1-p))
    d['le'],d['lm']=lgt(d.pe.clip(.02,.98)),lgt(d.pm)
    cut=d.dt.quantile(0.6); tr,te=d[d.dt<=cut].iloc[len(d)//10:],d[d.dt>cut]
    m=LogisticRegression(C=1e6).fit(tr[['le','lm']],tr.y); a,b=m.coef_[0]
    ll=lambda p,y: -np.mean(y*np.log(p)+(1-y)*np.log(1-p))
    pb=m.predict_proba(te[['le','lm']])[:,1]
    # bet when blended prob beats market price by 3%+ (at the close, DK price)
    te=te.assign(pb=pb); bets=[]
    for _,x in te.iterrows():
        for side,p,o in [('h',x.pb,x.close_ml_home),('a',1-x.pb,x.close_ml_away)]:
            ev=p*dec1(o)-1
            if ev>=0.03: bets.append((dec1(o)-1) if (x.y==1)==(side=='h') else -1)
    print(f'  {lg}: weights Elo {a:.2f} / market {b:.2f} | test log loss market {ll(te.pm,te.y):.4f} vs blend {ll(pb,te.y):.4f} vs Elo alone {ll(te.pe.clip(.02,.98),te.y):.4f} | blend bets (3%+ edge at close): n={len(bets)} ROI {100*np.mean(bets) if bets else 0:+.1f}%')
print('\n[C2] ELO MODEL BLENDED WITH THE MARKET (Benter framework), fit on first 60% of games, tested on the rest')
elo_test('NBA',load('nba'),12,60)
elo_test('NHL',load('nhl'),8,35)
oc=pd.read_csv('/tmp/od/research/espn_open_close.csv.gz'); oc['margin']=oc.home_score-oc.away_score; oc['dt']=pd.to_datetime(oc.day.astype(str))
elo_test('NCAAB',oc,20,80)
