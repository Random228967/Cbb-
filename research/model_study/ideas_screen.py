# Dec 31 2026: 1,000+ rule screen. RULE (written before running): choose on the early part, judge once on the later part.
# Props: choose = games to Nov 30 2026, judge = Dec 1 on. Game lines: hist_cands own train/holdout seasons. One bet per game+player+stat+side (props) or game+market+side (lines): the first look that qualifies.
# A rule advances if on the early part: n >= 100, value against the closing fair price > 0 with t (by game) >= 2.5, AND profit > 0. It SURVIVES if on the later part: n >= 30, value > 0 with t >= 1.64, and profit > 0,
# and for props the price was still there at the next look with value > 0 (so it could really be bet).
import pandas as pd, numpy as np, itertools, re, sys, json
def tg(v,g):
    s=pd.DataFrame({'v':v,'g':g}).dropna(); 
    if len(s)<5: return len(s),np.nan,np.nan
    m=s.v.mean(); e=s.assign(r=s.v-m).groupby('g').r.sum(); se=np.sqrt((e**2).sum())/len(s); return len(s),m,m/se if se>0 else np.nan
A=pd.read_pickle('/tmp/model/prop_rows.pkl'); A=A[A.edge_us>-0.03].sort_values('hrs',ascending=False,kind='stable').reset_index(drop=True); A['key']=A.gid+A.player+A.stat+A.side; A['late']=A.day>='2026-12-01'
B=pd.read_pickle('/tmp/model/hist_cands.pkl').sort_values('hrs',ascending=False,kind='stable').reset_index(drop=True); B['key']=B.gid.astype(str)+B.mk+B.side.astype(str); B['late']=B.season=='holdout'
def score(D,mask,ty):
    Q=D[mask].drop_duplicates('key'); o={}
    for nm,q in(('a',Q[~Q.late]),('b',Q[Q.late])):
        n,v,t=tg(q.clv,q.gid); o.update({nm+'n':len(q),nm+'v':v,nm+'t':t,nm+'roi':q.pnl.mean() if len(q) else np.nan,nm+'win':(q.pnl>0).sum()/max(1,(q.pnl!=0).sum())})
        if ty=='A': o[nm+'stay']=q.nprice.notna().mean() if len(q) else np.nan; o[nm+'nv']=q.nclv.mean()
    return o
def grid():
    R=[]
    for ref,th,st,sd,bk,(lo,hi) in itertools.product(('edge_us','edge_pin'),(0,.01,.02,.03,.05),(None,'P','R','A','T'),(None,'O','U'),(None,'draftkings','fanduel','fanatics'),((0,13),(6,13),(2,5.5),(0,1.6))):
        c=[f'{ref} >= {th}',f'hrs >= {lo} and hrs <= {hi}']+([f"stat == '{st}'"] if st else [])+([f"side == '{sd}'"] if sd else [])+([f"book == '{bk}'"] if bk else []); R.append(('A',' and '.join(c),'grid'))
    for ref,th,mk,bk,(lo,hi),x in itertools.product(('ev','ev_cons'),(0,.01,.02,.03),('h2h','spreads','totals'),(None,'draftkings','fanduel','fanatics','betmgm','williamhill_us','betrivers'),((0,99),(0,3),(3,8),(8,99)),(None,'side == 0','side == 1')):
        c=[f'{ref} >= {th}',f"mk == '{mk}'",f'hrs >= {lo} and hrs < {hi}']+([f"book == '{bk}'"] if bk else [])+([x] if x else []); R.append(('B',' and '.join(c),'grid'))
    return R
OK=set('and or not'.split())
def safe(c,D): 
    toks=re.findall(r"'[^']*'|\"[^\"]*\"|[A-Za-z_]\w*|\d*\.?\d+|==|!=|<=|>=|<|>|[()\-]|\S",c)
    return all(re.fullmatch(r"'[\w ]*'|\"[\w ]*\"|\d*\.?\d+|==|!=|<=|>=|<|>|[()\-]",t) or t in OK or t in D.columns and t not in('clv','clv_pin','pnl','nprice','nclv','npnl','res','uclv','late','season','day') for t in toks)
def run(R):
    out=[]
    for ty,c,src in R:
        D=A if ty=='A' else B
        if not safe(c,D): out.append(dict(ty=ty,rule=c,src=src,bad=1)); continue
        try: out.append(dict(ty=ty,rule=c,src=src,**score(D,D.eval(c).astype(bool),ty)))
        except Exception as e: out.append(dict(ty=ty,rule=c,src=src,bad=1))
    T=pd.DataFrame(out); T['adv']=(T.an>=100)&(T.av>0)&(T['at']>=2.5)&(T.aroi>0)
    T['surv']=T.adv&(T.bn>=30)&(T.bv>0)&(T.bt>=1.64)&(T.broi>0)&((T.ty=='B')|(T.bnv>0)); return T
if __name__=='__main__':
    print(A.shape,B.shape,B.late.mean()); T=run(grid()); T.to_pickle('/tmp/model/grid.pkl'); pd.set_option('display.width',250,'display.max_colwidth',120)
    print('rules',len(T),'with n>=100 early',(T.an>=100).sum(),T[T.an>=100].groupby('ty').size().to_dict(),'advanced',T.groupby('ty').adv.sum().to_dict(),'survived',T.groupby('ty').surv.sum().to_dict())
    c=['ty','rule','an','av','at','aroi','bn','bv','bt','broi','bwin','bstay','bnv']
    for ty in 'AB': print(T[T.surv&(T.ty==ty)].sort_values('bt',ascending=False)[c].round(3).head(14).to_string()); print(T[T.adv&(T.ty==ty)][['av','aroi','bv','broi','bnv','bstay']].mean().round(3).to_dict())
    print(A[A.edge_us>=.02].groupby('book').agg(n=('clv','size'),v=('clv','mean'),stay=('nprice',lambda x:x.notna().mean()),roi=('pnl','mean')).round(3))
