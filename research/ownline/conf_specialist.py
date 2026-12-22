# CS1-CS3 (pre-registered Dec 21 2026): per-conference softness of the DK/ESPN BET opener vs our own line. Needs /tmp/model/own_ncaab.pkl.
import numpy as np, pandas as pd
from scipy.stats import spearmanr
R=pd.read_pickle('/tmp/model/own_ncaab.pkl'); R=R[R.conf&(R.season<2027)&(R.nobs>=3)].copy()
KEY={'Yale':'Ivy','Howard':'MEAC','Denver':'Summit','Winthrop':'Big South','Liberty':'CUSA','Wagner':'NEC','Gonzaga':'WCC','Vermont':'America East','Montana Griz':'Big Sky','Furman':'SoCon','Colgate':'Patriot','McNeese':'Southland','Utah Valley':'WAC','Oakland':'Horizon','Siena':'MAAC','Villanova':'Big East','UC Irvine':'Big West','Morehead':'OVC','San Diego State':'Mountain West','Drake':'MVC','Stanford':'Pac-12/ACC','Toledo':'MAC','Lipscomb':'ASUN','Southern Jag':'SWAC','Purdue Boiler':'Big Ten','Troy':'Sun Belt','Hofstra':'CAA','Memphis':'American','Auburn':'SEC','Baylor':'Big 12','Duke':'ACC','Dayton':'A-10'}
R['cf']=None
for s,g in R.groupby('season'):
    p={}
    def f(x):
        while p.setdefault(x,x)!=x: x=p[x]
        return x
    for h,a in zip(g.hid,g.aid): p[f(h)]=f(a)
    nm=dict(zip(g.hid,g.home)); nm.update(zip(g.aid,g.away)); lab={}
    for t in list(p):
        for k,v in KEY.items():
            if nm[t].startswith(k): lab[f(t)]=v if (k!='Stanford' or s==2024) else lab.get(f(t),'ACC')
    R.loc[g.index,'cf']=[lab.get(f(h)) for h in g.hid]
R['cf']=R.cf.replace({'Pac-12/ACC':'Pac-12'}); print('unlabelled',R.cf.isna().sum())
R['m']=R.hs-R.as_; R['t']=R.hs+R.as_
def bets(th,kind):
    if kind=='sp':
        D=R[R.open_spread.notna()&R.close_spread.notna()].copy(); d=D.own_m+D.open_spread; res=D.m+D.open_spread; clv=D.open_spread-D.close_spread; rc=D.m+D.close_spread
    else:
        D=R[R.open_total.notna()&R.close_total.notna()].copy(); d=D.own_t-D.open_total; res=D.t-D.open_total; clv=D.close_total-D.open_total; rc=D.t-D.close_total
    sd=np.sign(d); D['res']=np.sign(res*sd); D['clv']=clv*sd; D['rc']=np.sign(rc*sd); D['mv']=clv.abs(); D['d']=d
    return D,D[(d.abs()>=th)&(D.res!=0)]
for kind,th in(('sp',2),('tot',3)):
    A,B=bets(th,kind); B=B.assign(sel=B.season<2026)
    base=(B[B.sel].res>0).mean(); print(f'\n=== {kind} |diff|>={th}: select {base:.3f} n={B.sel.sum()}  holdout {(B[~B.sel].res>0).mean():.3f} n={(~B.sel).sum()}')
    r=[]
    for c,g in B.groupby('cf'):
        s,h=g[g.sel],g[~g.sel]
        if len(s)<60 or len(h)<20: continue
        w=(s.res>0).sum(); a=A[A.cf==c]
        if kind=='sp': own=(a.own_m-a.m).abs().mean(); op=(a.open_spread+a.m).abs().mean(); cl=(a.close_spread+a.m).abs().mean()
        else: own=(a.own_t-a.t).abs().mean(); op=(a.open_total-a.t).abs().mean(); cl=(a.close_total-a.t).abs().mean()
        r.append(dict(cf=c,n_s=len(s),ats_s=w/len(s),shr=(w+300*base)/(len(s)+300),a24=(s[s.season==2024].res>0).mean(),a25=(s[s.season==2025].res>0).mean(),clv24=s[s.season==2024].clv.mean(),clv25=s[s.season==2025].clv.mean(),n_h=len(h),ats_h=(h.res>0).mean(),clv_h=h.clv.mean(),all=(g.res>0).mean(),vsclose=(g.rc>0).sum()/(g.rc!=0).sum(),move=a.mv.mean(),own=own,open=op,close=cl))
    T=pd.DataFrame(r).sort_values('shr',ascending=False).round(3); print(T.to_string(index=False))
    print('rank corr select vs holdout: ATS',np.round(spearmanr(T.ats_s,T.ats_h),3),' CLV',np.round(spearmanr((T.clv24+T.clv25)/2,T.clv_h),3))
    print('chi2-ish spread of ATS: sd of z across conf (1 = pure noise):',round(np.std([(x.all-(B.res>0).mean())/np.sqrt(.25/(x.n_s+x.n_h)) for x in T.itertuples()]),2))
