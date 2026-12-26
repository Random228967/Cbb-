# F3 (Dec 26 2026): the boost-board rule at a 25% boost, as used live: straight game bets priced -200 to -140, the fairest one per book per day. Same data as t_boost.py (read before at 30%).
import io,contextlib
with contextlib.redirect_stdout(io.StringIO()): exec(open('/tmp/cbb/research/strategy_tests/t_boost.py').read())
r2=np.random.default_rng(11); Y=X[(X.price>=-200)&(X.price<=-140)]
def one(q,t):
    q=q.sort_values(['i','ev'],ascending=[True,False]); k=['five','lg','day','book']; q=q[q.i==q.groupby(k).i.transform('min')].sort_values('ev',ascending=False).drop_duplicates(k)
    for b in(0,.25):
        pnl=np.where(q.w==1,(q.d-1)*(1+b),np.where(q.w==.5,0,-1.)); ex=(q.p*(1+(q.d-1)*(1+b))-1).mean(); D=q.day.unique(); G=[pnl[(q.day==d).values] for d in D]; bs=[np.concatenate([G[k] for k in r2.integers(0,len(G),len(G))]).mean() for _ in range(3000)]
        print(f"{t:22s} boost {b:.0%} n={len(q)} days={len(D)} {int((q.w==1).sum())}-{int((q.w==0).sum())} avg odds {q.d.mean():.2f} ROI {100*pnl.mean():+.1f}% [{100*np.quantile(bs,.05):+.1f},{100*np.quantile(bs,.95):+.1f}] expected {100*ex:+.1f}%")
M=Y[Y.mk=='h2h']; one(M,'moneylines, all'); one(M[M.lg.str.contains('nba')],'moneylines, NBA'); one(M[M.lg.str.contains('nba')&(M.book=='fanduel')],'NBA at FanDuel'); one(M[M.book=='fanduel'],'all at FanDuel')
