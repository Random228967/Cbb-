import sys, glob, json; sys.path.insert(0,'/tmp/rt')
from load import *
nfl=load('nfl').dropna(subset=['close_spread']).copy(); nfl['L']=nfl.close_spread.abs(); nfl['fm']=np.where(nfl.close_spread<0,nfl.margin,-nfl.margin)
print('[A3] BUYING HALF POINTS IN THE NFL (closing lines of exactly 3 or 7)')
dec1=lambda o: 1+o/100 if o>0 else 1+100/-o
for K in [3,7]:
    x=nfl[nfl.L==K]; pw=(x.fm>K).mean(); pp=(x.fm==K).mean(); pl=(x.fm<K).mean()
    # favorite -K at -110 vs -(K-0.5) at price P: EV equal when pw*dec(-110)-1 ... solve break-even alt price
    ev_base=pw*(dec1(-110)-1)-pl
    # at -(K-0.5): wins = pw+pp, losses = pl. find price where EV equals base
    from scipy.optimize import brentq
    f=lambda pr: (pw+pp)*(dec1(-pr)-1)-pl-ev_base
    be=brentq(f,100,400)
    dw=(x.fm<K).mean(); dpush=pp; dwin=(x.fm<K).mean()
    # dog +(K-0.5) -> +K: at +K push becomes push instead of loss
    ev_dog=dwin*(dec1(-110)-1)-(pw+pp)
    g=lambda pr: dwin*(dec1(-pr)-1)-pw-ev_dog
    be2=brentq(g,100,400)
    print(f'  lines of {K} (n={len(x)}): favorite wins by exactly {K} in {100*pp:.1f}%. Buying -{K} -> -{K-0.5} is worth it up to about -{be:.0f}; dog +{K-0.5} -> +{K} up to about -{be2:.0f}')
# ---- F2. Wong teaser dog legs by season ----
dg=nfl[(nfl.L>=1.5)&(nfl.L<=2.5)].copy(); dg['w']=np.where(-dg.fm>-(dg.L+6),1.0,np.where(-dg.fm==-(dg.L+6),np.nan,0.0))
print('\n[F2] WONG TEASER underdog legs (+1.5/+2.5 to +7.5/+8.5) by season:',' '.join(f'{s}:{100*y.w.mean():.0f}% (n={y.w.notna().sum()})' for s,y in dg.groupby('season')))
p=dg.w.mean()
for pr in [-120,-125,-130]: print(f'  2-team teaser, both legs underdogs, at {pr}: ROI {100*(p*p*dec1(pr)-1):+.1f}%')
fv=nfl[(nfl.L>=7.5)&(nfl.L<=8.5)]; print('  favorite legs 2018-22 vs 2023-26: %.0f%% / %.0f%%'%(100*(fv[fv.season<=2022].fm>fv[fv.season<=2022].L-6).mean(),100*(fv[fv.season>=2023].fm>fv[fv.season>=2023].L-6).mean()))
# ---- E2. value of adding Caesars + BetRivers ----
imp=lambda o: (-o/(-o+100)) if o<0 else 100/(o+100)
rows=[]
for f in sorted(glob.glob('/tmp/od/oddsapi_hist/basketball_ncaab/*.json')):
    d=json.load(open(f))
    for s in d['snaps']:
        for g in s.get('data') or []:
            bk={b['key']:{m['key']:m for m in b['markets']} for b in g['bookmakers']}
            if 'pinnacle' not in bk: continue
            for mk in ['h2h','spreads','totals']:
                pm=bk['pinnacle'].get(mk)
                if not pm or len(pm['outcomes'])!=2: continue
                o1,o2=pm['outcomes']; q1,q2=imp(o1['price']),imp(o2['price'])
                for side,o,fp in [(o1['name'],o1,q1/(q1+q2)),(o2['name'],o2,q2/(q1+q2))]:
                    ev={}
                    for b in ['draftkings','fanduel','fanatics','williamhill_us','betrivers']:
                        m=bk.get(b,{}).get(mk)
                        oo=[x for x in (m or {}).get('outcomes',[]) if x['name']==side and x.get('point')==o.get('point')]
                        if oo: ev[b]=fp*dec1(oo[0]['price'])-1
                    if len(ev)==5: rows.append(ev)
E=pd.DataFrame(rows); b3=E[['draftkings','fanduel','fanatics']].max(axis=1); b5=E.max(axis=1)
print(f'\n[E2] COLLEGE: best of your 3 books {100*b3.mean():+.2f}% vs best of 5 (+Caesars, BetRivers) {100*b5.mean():+.2f}% avg edge; a +2%-or-better price shows up {100*(b3>=.02).mean():.2f}% vs {100*(b5>=.02).mean():.2f}% of the time (n={len(E)})')
