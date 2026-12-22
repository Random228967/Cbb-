# X1/X2 (pre-registered Dec 21 2026): AGREE rule on never-used 2024-25 days; the price must still be there ~5 minutes later.
import json,glob,gzip,sys,numpy as np,pandas as pd,re
src=open('/tmp/cbb/research/model_study/hb.py').read().split("rows = []\nfor f in sorted")[0]; exec(src)
SL['icehockey_nhl']={}; v=[]
for f in glob.glob(ROOT+'/sbr2/nhl-hockey/*.gz'):
    for l in gzip.open(f,'rt'):
        g=json.loads(l)
        if g.get('status')=='Final' and g['hs']!=g['as']: v.append((pd.Timestamp(g['start']).tz_convert('UTC'),g['home'],g['away'],g['hs'],g['as'],None))
sdf['icehockey_nhl']=pd.DataFrame(v,columns=['start','home','away','hs','as','bk']).drop_duplicates(['start','home','away'])
MY=['draftkings','fanduel','fanatics']; OTH=['betmgm','williamhill_us','betrivers','espnbet']; SHARPX=('pinnacle','betonlineag','lowvig')
def power(a,b):   # power no-vig: puts more of the vig on longshots
    p,q=imp(a),imp(b); lo,hi=1.,1.6
    for _ in range(40):
        k=(lo+hi)/2
        if p**k+q**k>1: lo=k
        else: hi=k
    return p**k
def ents(g,mk):
    o={}
    for b in g['bookmakers']:
        e=two(outcomes(b,mk),mk,g['home_team'],g['away_team'])
        if e and ok(e[1]) and ok(e[2]): o[b['key']]=e
    return o
rows=[]; ng=miss=0
for f in sorted(glob.glob(ROOT+'/oddsapi_h5m/*/*.json')):
    r=json.load(open(f)); lg=r['sport']; S=sorted(r['snaps'],key=lambda s:s['at']); T=[pd.Timestamp(s['at']) for s in S]
    maps=[{g['id']:g for g in s['data']} for s in S]; pairs=[(i,i+1) for i in range(len(S)-1) if 0<(T[i+1]-T[i]).total_seconds()<=660]
    sc={}
    for i,j in pairs:
        for gid,g in maps[i].items():
            st=pd.Timestamp(g['commence_time'])
            if st<=T[j]+pd.Timedelta(minutes=5) or gid not in maps[j]: continue
            if gid not in sc: sc[gid]=find_score(lg,st,g['home_team'],g['away_team']); ng+=1; miss+=sc[gid] is None
            for mk in(('h2h','totals') if 'ncaab' in lg else('h2h',)):
                a,b=ents(g,mk),ents(maps[j][gid],mk)
                if 'pinnacle' not in a: continue
                sl=SL[lg].get(mk,0); later=[ents(maps[k][gid],mk).get('pinnacle') for k in range(j+1,len(S)) if gid in maps[k] and T[k]<st]; later=[x for x in later if x]
                for B in MY+OTH:
                    if B not in a: continue
                    L=a[B][0]; pf=fair_first(a['pinnacle'],mk,L,sl)
                    if pf is None: continue
                    o=[fair_first(x,mk,L,sl) for k,x in a.items() if k!=B and k not in SHARPX]; o=[x for x in o if x is not None]
                    if len(o)<3: continue
                    c=float(np.median(o))
                    for sd in(0,1):
                        fl=lambda p:p if sd==0 else 1-p
                        pr=a[B][1+sd]
                        if not -250<=pr<=300: continue
                        ev=fl(pf)*dec(pr)-1; ec=fl(c)*dec(pr)-1
                        if ev<0 and ec<0.005: continue
                        d=dict(lg=lg,mk=mk,book=B,mine=B in MY,side=sd,gid=gid,at=T[i],start=st,hrs=(st-T[j]).total_seconds()/3600,price=pr,ev=ev,ec=ec,gap=abs(L-a['pinnacle'][0]))
                        if mk=='h2h': pw=power(*a['pinnacle'][1:]); d['evp']=(pw if sd==0 else 1-pw)*dec(pr)-1
                        q=b.get(B); d['there']=bool(q and q[0]==L and dec(q[1+sd])>=dec(pr)-1e-9)
                        if d['there']:
                            p2=q[1+sd]; d['price2']=p2; pp=b.get('pinnacle'); x=fair_first(pp,mk,L,sl) if pp else None; d['ev2']=fl(x)*dec(p2)-1 if x is not None else np.nan
                        else: p2=pr
                        if later:
                            x=fair_first(later[-1],mk,L,sl); d['clv']=fl(x)*dec(p2)-1 if x is not None else np.nan
                            if mk=='h2h': x=power(*later[-1][1:]); d['clvp']=(x if sd==0 else 1-x)*dec(p2)-1
                        if sc[gid]:
                            hs,as_=sc[gid][:2]; m=((hs-as_) if sd==0 else (as_-hs)) if mk=='h2h' else ((hs+as_-L) if sd==0 else (L-hs-as_)); d['w']=1. if m>0 else .5 if m==0 else 0.; d['pnl']=dec(p2)-1 if m>0 else 0. if m==0 else -1.
                        rows.append(d)
D=pd.DataFrame(rows); D.to_pickle('/tmp/model/x1.pkl'); print('games',ng,'no score',miss,'candidate rows',len(D))
def s(n,g):
    g=g.sort_values(['at','price'],ascending=[True,False]).drop_duplicates(['gid','mk','side'])
    if len(g)<3: print(f'{n:52} n={len(g)}'); return
    c=g.clv.dropna(); q=g.pnl.dropna(); k=g.clvp.dropna() if 'clvp' in g else []
    print(f"{n:52} n={len(g):4} win {(g.w==1).mean():.2f} ROI {100*q.mean():+6.1f}% ±{164.5*q.std()/len(q)**.5:4.1f} | CLV {100*c.mean():+5.2f}% ±{164.5*c.std()/max(1,len(c))**.5:4.2f} (n={len(c)}) beat {100*(c>0).mean():.0f}%"+(f" | power CLV {100*k.mean():+5.2f}%" if len(k) else ''))
for lg in D.lg.unique():
    X=D[D.lg==lg]; q=X[(X.ev>=.025)&(X.ec>=.01)]; print('\n=====',lg)
    for nm,Y in(('YOUR 3 BOOKS',q[q.mine]),('other 4 books',q[~q.mine])):
        print('--',nm,'still there 5 min later:',round(Y.there.mean(),2) if len(Y) else None,'of',len(Y))
        s(nm+' PRIMARY (there + re-check passes)',Y[Y.there&(Y.ev2>=.025)]); s('   price gone by 5 min',Y[~Y.there])
        for mk in Y.mk.unique(): s('   '+mk,Y[Y.there&(Y.ev2>=.025)&(Y.mk==mk)])
        for B in Y.book.unique(): s('   '+B,Y[Y.there&(Y.ev2>=.025)&(Y.book==B)])
    # descriptive only
    Y=X[X.mine&X.there]
    for a in(.0,.01,.02,.04): s(f'  desc: your books, pin edge {a:.2f}+, US {.0 if a<.02 else .01}+',Y[(Y.ev2>=a)&(Y.ec>=(0 if a<.02 else .01))])
    s('  desc: your books, POWER pin edge 1%+ and US 1%+',Y[(Y.get('evp',np.nan)>=.01)&(Y.ec>=.01)])
    s('  desc: control, all your-book prices kept',Y)
