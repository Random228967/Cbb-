import sys,io,contextlib,itertools
exec(open('/tmp/cbb/research/strategy_tests/t_x1.py').read().split("rows=[]; ng=miss=0")[0])
rng=np.random.default_rng(7); legs=[]; pinrows=[]
for f in sorted(glob.glob(ROOT+'/oddsapi_h5m/*/*.json')+glob.glob(ROOT+'/oddsapi_hist/*/*.json')):
    five='h5m' in f; r=json.load(open(f)); lg=r['sport']; S=sorted(r['snaps'],key=lambda s:s['at']); T=[pd.Timestamp(s['at']) for s in S]; maps=[{g['id']:g for g in s['data']} for s in S]; sc={}
    def score(gid,g):
        if gid not in sc: sc[gid]=find_score(lg,pd.Timestamp(g['commence_time']),g['home_team'],g['away_team'])
        return sc[gid]
    last={}
    for i in range(len(S)):
        for gid,g in maps[i].items():
            if pd.Timestamp(g['commence_time'])>T[i]: last[gid]=(g,(pd.Timestamp(g['commence_time'])-T[i]).total_seconds()/3600)
    for gid,(g,h) in last.items():
        p=ents(g,'h2h').get('pinnacle'); s=score(gid,g) if p else None
        if p and s and s[0]!=s[1]: pinrows.append((lg,'h5m' if five else 'hist',imp(p[1])/(imp(p[1])+imp(p[2])),power(p[1],p[2]),float(s[0]>s[1])))
    for i in range(len(S)):
        if five and not(i+1<len(S) and (T[i+1]-T[i]).total_seconds()<=660): continue
        for gid,g in maps[i].items():
            st=pd.Timestamp(g['commence_time'])
            if st<=T[i]+pd.Timedelta(minutes=12) or (five and gid not in maps[i+1]): continue
            for mk in('h2h','totals','spreads'):
                a=ents(g,mk)
                if 'pinnacle' not in a: continue
                b=ents(maps[i+1][gid],mk) if five else a; sl=SL[lg].get(mk,0); pe=a['pinnacle']
                for B in MY:
                    if B not in a: continue
                    L=a[B][0]; x=fair_first(pe,mk,L,sl)
                    if x is None or abs(L-pe[0])>1: continue
                    o=[fair_first(y,mk,L,sl) for k,y in a.items() if k!=B and k not in SHARPX]; o=[y for y in o if y is not None]
                    if len(o)<3: continue
                    c=float(np.median(o)); 
                    for sd in(0,1):
                        pr=a[B][1+sd]
                        if not -250<=pr<=200: continue
                        p=x if sd==0 else 1-x
                        if mk=='h2h': w=power(pe[1],pe[2]); p=min(p,w if sd==0 else 1-w)
                        if (c if sd==0 else 1-c)*dec(pr)-1<-.04: continue
                        q=b.get(B)
                        if five and not(q and q[0]==L and dec(q[1+sd])>=dec(pr)-1e-9): continue
                        s=score(gid,g)
                        if not s: continue
                        hs,as_=s[:2]; m={'h2h':(hs-as_)*(1-2*sd),'spreads':(hs-as_+L)*(1-2*sd),'totals':(hs+as_-L)*(1-2*sd)}[mk]
                        legs.append((five,lg,r['date'],i,B,gid,mk,sd,pr,p,p*dec(pr)-1,1. if m>0 else .5 if m==0 else 0.))
P=pd.DataFrame(pinrows,columns=['lg','set','prop','power','y'])
print('C1 Pinnacle moneyline calibration (last snapshot before the game)')
for lg,g in P.groupby('lg'):
    ll=lambda p:-(g.y*np.log(p)+(1-g.y)*np.log(1-p)).mean(); print(lg,len(g),'log loss proportional %.4f power %.4f'%(ll(g.prop),ll(g.power)))
    z=pd.concat([g.assign(f=g.prop,w=g.power,r=g.y),g.assign(f=1-g.prop,w=1-g.power,r=1-g.y)]); z['b']=pd.cut(z.f,[0,.1,.2,.3,.4,.5])
    print(z.groupby('b',observed=True).agg(n=('r','size'),proportional=('f','mean'),power=('w','mean'),actual=('r','mean')).round(3).to_string())
X=pd.DataFrame(legs,columns=['five','lg','day','i','book','gid','mk','sd','price','p','ev','w']); X['d']=X.price.map(dec)
print('\nlegs',len(X)); res=[]
for (five,lg,day,B),g in X.groupby(['five','lg','day','book']):
    g=g.sort_values('i'); g=g[g.i==g.i.min()].sort_values('ev',ascending=False).drop_duplicates('gid')
    for n in(1,2,3):
        t=g.head(n)
        if len(t)<n: continue
        D=np.prod([1. if w==.5 else d for w,d in zip(t.w,t.d)]); win=bool((t.w>0).all()); push=bool((t.w==.5).all())
        for b in(0,.2,.25,.3,.5): res.append((five,lg,B,day,n,b,0. if push else (D-1)*(1+b) if win else -1.,np.prod(t.p)*(1+(np.prod(t.d)-1)*(1+b))-1,win,(np.prod(t.d)-1)*(1+b)))
R=pd.DataFrame(res,columns=['five','lg','book','day','n','boost','pnl','ev','win','pay']); R.to_pickle('/tmp/model/boost.pkl')
def tab(q,t):
    print('\n'+t); print(q.groupby(['n','boost']).agg(bets=('pnl','size'),days=('day','nunique'),win=('win','mean'),roi=('pnl','mean'),se=('pnl',lambda x:x.std()/len(x)**.5),expected=('ev','mean'),pays=('pay','median')).round(3).to_string())
for five in(False,True): tab(R[(R.five==five)&R.lg.str.contains('ncaab|nba')],'five-minute data 2025' if five else '2026 snapshots')
tab(R[R.lg.str.contains('nhl')],'NHL'); tab(R,'ALL')
print(R[(R.n==1)&(R.boost==.3)].groupby('book').agg(n=('pnl','size'),roi=('pnl','mean'),exp=('ev','mean')).round(3))
