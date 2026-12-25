from tr_bt import *
A=pd.read_pickle('A.pkl').reset_index(drop=True); A['h']=1-A.neu; A['mo']=pd.to_datetime(A.d,unit='D').dt.month; tr=A.y==2025
fitl=lambda X,q:np.linalg.lstsq(X,q.m,rcond=None)[0]
# A avg with W2 : weight fitted on 2025
gr=np.arange(0,1.01,.05); e=[(A[tr].m-(g*A[tr].p+(1-g)*A[tr].w)).abs().mean() for g in gr]; ga=gr[int(np.argmin(e))]; A['pA']=ga*A.p+(1-ga)*A.w
# B mismatch: piecewise scale beyond K
bB=None
for K in(10,15,20,25,30):
    X=lambda q:np.c_[q.raw,np.sign(q.raw)*np.maximum(0,q.raw.abs()-K),q.h]; b=fitl(X(A[tr]),A[tr]); er=(A[tr].m-X(A[tr])@b).abs().mean()
    if bB is None or er<bB[0]: bB=(er,K,b)
K,b=bB[1:]; A['pB']=np.c_[A.raw,np.sign(A.raw)*np.maximum(0,A.raw.abs()-K),A.h]@b
# C by month
A['pC']=A.p
for mo in A.mo.unique():
    k=tr&(A.mo==mo)
    if k.sum()>200: z=fitl(np.c_[A[k].raw,A[k].h],A[k]); A.loc[A.mo==mo,'pC']=np.c_[A[A.mo==mo].raw,A[A.mo==mo].h]@z
D=A.dropna(subset=['op','cl']); D=D[(D.op-D.cl).abs()<=12].copy(); t=D.y==2025
z=fitl(np.c_[D[t].p,D[t].op],D[t]); D['pD']=np.c_[D.p,D.op]@z
print('A weight new %.2f | B K=%d coef %s | D weights ours %.2f open %.2f'%(ga,K,b.round(3),*z))
print('ALL GAMES miss'); print(A.groupby('y')[['p']].size().to_dict(),{y:{k:round((q.m-q[k]).abs().mean(),3) for k in('p','pA','pB','pC','w')} for y,q in A.groupby('y')})
print('LINED miss',{y:{k:round((q.m-q[k]).abs().mean(),3) for k in('p','pA','pB','pC','pD','op','cl')} for y,q in D.groupby('y')})
for k in('pA','pB','pC'):
    for y in(2026,2027): q=A[A.y==y]; d=(q.m-q[k]).abs()-(q.m-q.p).abs(); print(k,y,'%+.3f +-%.3f'%(d.mean(),1.645*d.std()/len(d)**.5))
H=D[D.y>2025].reset_index(drop=True); D=D.reset_index(drop=True)
for k in('p','pA','pB','pC'): bet(H,k,show=k+' 3+ off open 26+27')
for y,q in D.groupby('y'): q=q.reset_index(drop=True); bet(q,'p','cl',show=f'{y} 3+ off CLOSE'); bet(q,'pA',show=f'{y} pA 3+ open')
# regression: does ours add beyond the close / open?
for l in('op','cl'):
    q=H; X=np.c_[q[l],q.p-q[l]]; b_,*_=np.linalg.lstsq(X,q.m,rcond=None); r=q.m-X@b_; V=np.linalg.inv(X.T@X)*r.var(); print('weight beyond',l,'%.2f +-%.2f'%(b_[1],1.645*V[1,1]**.5))
# leakage check: shuffle test - use ratings one extra day old
o1=walk3; 
import m2
def lag(y,k=2):
    q=Y[y]; pr=priors(DEF,y); out=[]
    for d in np.unique(q['d']):
        r=fit2(q,d-k,pr,DEF,40) if (q['d']<d-k).any() else fit2(q,d,pr,DEF,40); kk=np.where(q['d']==d)[0]; i,j=q['h'][kk],q['a'][kk]; out.append(pd.DataFrame(dict(gid=q['g'].gid.values[kk],pl=s0*((r[0][i]*r[1][j]-r[0][j]*r[1][i])*r[3]*r[2][i]*r[2][j]*r[4]/100)+c0*(1-q['neu'][kk]))))
    return pd.concat(out)
s0,c0=1.045,3.07; L=pd.concat([lag(2026),lag(2027)]); q=H.merge(L,on='gid').reset_index(drop=True); bet(q,'pl',show='ratings 2 days staler'); q['shift']=0
for lab,k in(('Nov',[11]),('Dec',[12]),('Jan-Apr',[1,2,3,4])): bet(H[H.mo.isin(k)].reset_index(drop=True),'p',show='month '+lab)
D.to_pickle('D.pkl')
