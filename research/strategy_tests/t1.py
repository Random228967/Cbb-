import pandas as pd, numpy as np, json
rng=np.random.default_rng(1)
def boot(v, groups=None, n=4000):
    v=np.asarray(v,float)
    if groups is None:
        bs=[rng.choice(v,len(v)).mean() for _ in range(n)]
    else:
        by={}; [by.setdefault(g,[]).append(x) for g,x in zip(groups,v)]
        keys=list(by); arr={k:np.array(by[k]) for k in keys}
        bs=[np.concatenate([arr[k] for k in rng.choice(keys,len(keys))]).mean() for _ in range(n)]
    return np.percentile(bs,5),np.percentile(bs,95)
df=pd.read_pickle('/tmp/model/hist_cands.pkl'); df=df[(df.res!=0.5)&(df.lg=='basketball_ncaab')]
df['day']=df['at'].dt.tz_convert('America/New_York').dt.date
g=df[(df.ev>=.02)&(df.ev_cons>=.01)].sort_values('at').drop_duplicates(['gid','mk','side']).copy()
print('AGREE backtest n',len(g),'ROI %.1f%%'%(100*g.pnl.mean()))
# --- B. timing: hours before tip + time of day found
g['etH']=g['at'].dt.tz_convert('America/New_York').dt.hour
print('\n[TIMING] by hours before tip')
for lo,hi in [(0,3),(3,8),(8,16),(16,99)]:
    x=g[(g.hrs>=lo)&(g.hrs<hi)]; 
    if len(x): print(f'  {lo}-{hi}h: n={len(x)} ROI {100*x.pnl.mean():+.1f}% CI {tuple(round(100*c,1) for c in boot(x.pnl,x.day))} CLV {100*x.clv.mean():+.2f}%')
print('[TIMING] by ET clock time found')
for lo,hi in [(0,9),(9,12),(12,16),(16,24)]:
    x=g[(g.etH>=lo)&(g.etH<hi)]
    if len(x): print(f'  {lo}-{hi}ET: n={len(x)} ROI {100*x.pnl.mean():+.1f}% CLV {100*x.clv.mean():+.2f}%')
# --- C. CLV of AGREE picks vs Pinnacle close (clv column = vs pinnacle close?)
print('\n[CLV] AGREE picks: mean clv %.2f%%, share positive %.0f%%'%(100*g.clv.mean(),100*(g.clv>0).mean()))
for lo,hi in [(-1,0),(0,.02),(.02,.05),(.05,1)]:
    x=g[(g.clv>=lo)&(g.clv<hi)]; print(f'  CLV {lo}..{hi}: n={len(x)} ROI {100*x.pnl.mean():+.1f}%')
# --- D. under vs over in AGREE totals
t=g[g.mk=='totals']
for s in t.side.unique():
    x=t[t.side==s]; print(f'[TOTALS side] {s}: n={len(x)} win {100*x.res.mean():.1f}% ROI {100*x.pnl.mean():+.1f}%')
# --- E. Kelly / bankroll simulation (resample AGREE bets in day order, 5 bets/day, 1 season=120 days)
print('\n[BANKROLL] start 100u; flat vs fractional Kelly on the backtest edge distribution; halved edges for realism')
bets=g[['P','dec','res','pnl','ev']].values
def sim(mode, frac=0.25, shrink=0.5, days=120, per=5, runs=4000):
    out=[]; dd=[]
    for _ in range(runs):
        b=100.0; peak=100; mdd=0
        idx=rng.integers(0,len(bets),days*per)
        for i in idx:
            P,dc,res,pnl,ev=bets[i]
            if mode=='flat': st=1.0
            else:
                p=1/dc*(1+ev*shrink)  # shrink stated edge
                k=max(0,(p*dc-1)/(dc-1)); st=b*k*frac
                st=min(st,b*0.05)
            # realized result: reduce true edge by shrink -> flip some wins: approximate by scaling pnl expectation
            win = rng.random() < (1/dc)*(1+ev*shrink)
            b += st*(dc-1) if win else -st
            peak=max(peak,b); mdd=max(mdd,(peak-b)/peak)
        out.append(b); dd.append(mdd)
    out=np.array(out); return np.median(out), np.percentile(out,5), np.mean(out<100), np.median(dd)
for m,f in [('flat',0),('kelly',.25),('kelly',.5)]:
    med,p5,pl,dd=sim(m,f); print(f'  {m} {f}: median end {med:.0f}u, 5th pct {p5:.0f}u, P(loss) {100*pl:.0f}%, median max drawdown {100*dd:.0f}%')
