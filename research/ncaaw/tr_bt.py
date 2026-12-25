from tr_m2 import *
import math,collections
LN={y:json.load(open(f'/tmp/tr/lines{y}.json')) for y in(2025,2026,2027)}
NEU={g[0]:g[6] for y in LN for g in LN[y]['G']}
for y in(2025,2026,2027): Y[y]['neu']=np.array([bool(NEU.get(i,0)) for i in Y[y]['g'].gid])
def walk3(y,o,fitneu=True):
    q=Y[y]; pr=priors(o,y); out=[]
    for d in np.unique(q['d']):
        r=fit2(q,d,pr,o,50); k=np.where(q['d']==d)[0]; i,j=q['h'][k],q['a'][k]; pos=r[2][i]*r[2][j]*r[4]
        out.append(pd.DataFrame(dict(gid=q['g'].gid.values[k],raw=(r[0][i]*r[1][j]-r[0][j]*r[1][i])*r[3]*pos/100,neu=q['neu'][k]*1,m=q['ph'][k]-q['pa'][k],d=d)))
    return pd.concat(out)
def w2():
    k0,k1,ca,cap,h=.45,.05,1.0,100,3; R=collections.defaultdict(float); o={}
    for y in(2024,2025,2026,2027):
        g=Y[y]['g']; n=collections.Counter(); mu=sum(R.values())/max(1,len(R)) if R else 0
        for t in list(R): R[t]=(R[t]-mu)*ca
        for d,G in g.groupby('date'):
            up=[]
            for r in G.itertuples():
                p=R[r.tid_h]-R[r.tid_a]+(0 if NEU.get(r.gid,0) else h); o[r.gid]=p; e=cap*math.tanh((r.pts_h-r.pts_a-p)/cap)
                for t,s in((r.tid_h,1),(r.tid_a,-1)): up.append((t,s*(k1+(k0-k1)*math.exp(-n[t]/6))*e))
            for t,v in up: R[t]+=v;n[t]+=1
    return o
W=w2(); T={}
for y in(2025,2026,2027):
    a=walk3(y,DEF); L={g[0]:(g[9],g[10]) for g in LN[y]['G'] if g[9] is not None and g[10] is not None}
    a['op']=[-L[i][0] if i in L else np.nan for i in a.gid]; a['cl']=[-L[i][1] if i in L else np.nan for i in a.gid]; a['w']=a.gid.map(W); a['y']=y; T[y]=a
f=T[2025]; s,c=np.linalg.lstsq(np.c_[f.raw,1-f.neu],f.m,rcond=None)[0]; print('scale %.3f home %.2f'%(s,c))
A=pd.concat(T.values()); A['p']=s*A.raw+c*(1-A.neu); A.to_pickle('/tmp/tr/A.pkl')
def ci(d,v,B=1500):
    g=collections.defaultdict(list)
    for a,b in zip(d,v): g[a].append(b)
    K=[(sum(x),len(x)) for x in g.values()]; K=np.array(K); r=np.random.RandomState(3); ix=r.randint(0,len(K),(B,len(K))); z=K[ix].sum(1); z=z[:,0]/z[:,1]; return np.percentile(z,5),np.percentile(z,95)
def bet(q,pc,line='op',th=3,worse=0,side=None,blind=False,show=''):
    e=q[pc]-q[line]; k=e.abs()>=th; q=q[k&(q[line]!=0)]; e=e[q.index] if q.index.is_unique else None; e=q[pc]-q[line]; sg=np.sign(e); fav=np.sign(q[line]); 
    if blind: sg=fav
    if side is not None: z=(sg==fav) if side=='fav' else (sg!=fav); q=q[z]; sg=sg[z]
    v=sg*(q.m-q[line])-worse; w=(v>0).sum(); l=(v<0).sum(); pu=(v==0).sum(); n=w+l
    if n<5: print(show,'n',n); return
    nz=v!=0; lo,hi=ci(q.d[nz],(v[nz]>0)*1.); mv=sg*(q.cl-q.op); u=np.where(v>0,1/1.1,np.where(v<0,-1,0)); print(f'{show:34s} {w}-{l}-{pu} {w/n:.1%} [{lo:.1%},{hi:.1%}] {u.sum():+.1f}u ROI {u.mean():+.1%} move {mv.mean():+.2f}')
if __name__=='__main__':
    A=A.reset_index(drop=True); D=A.dropna(subset=['op','cl']); D=D[(D.op-D.cl).abs()<=12].reset_index(drop=True)
    print('margin miss, lined games',{y:{k:round((q.m-q[k]).abs().mean(),2) for k in('p','w','op','cl')}|{'n':len(q)} for y,q in D.groupby('y')})
    H=D[D.y>2025].reset_index(drop=True)
    for y,q in list(D.groupby('y'))+[('POOLED 26+27',H)]:
        q=q.reset_index(drop=True); print('---',y); bet(q,'p',show='PRIMARY 3+ off open'); 
        bet(q,'p',blind=True,show='  blind favorite same games'); bet(q,'w',show='  W2 3+ off open')
    q=H
    for th in(1.5,5,7): bet(q,'p',th=th,show=f'{th}+ off open')
    for w in(.5,1,1.5,2): bet(q,'p',worse=w,show=f'3+ but {w} worse number')
    bet(q,'p','cl',show='3+ off CLOSE'); bet(q,'p',side='fav',show='favorites'); bet(q,'p',side='dog',show='underdogs')
