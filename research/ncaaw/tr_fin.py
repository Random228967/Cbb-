from tr_bt import *
D=pd.read_pickle('D.pkl'); A=pd.read_pickle('A.pkl'); A['mo']=pd.to_datetime(A.d,unit='D').dt.month; co={}
for mo,q in A[A.y==2025].groupby('mo'):
    if len(q)>200: z=np.linalg.lstsq(np.c_[q.raw,1-q.neu],q.m,rcond=None)[0]; co[int(mo)]=[round(float(z[0]),3),round(float(z[1]),2),len(q)]
print(co); json.dump(co,open('month.json','w'))
for y,q in list(D.groupby('y'))+[('26+27',D[D.y>2025])]:
    q=q.reset_index(drop=True); bet(q,'pC',show=f'{y} adjusted 3+ off open'); bet(q,'pC',blind=True,show='   blind favorite same games')
q=D[D.y>2025].reset_index(drop=True)
for w in(1,2): bet(q,'pC',worse=w,show=f'{w} worse')
bet(q,'pC','cl',show='adjusted 3+ off CLOSE'); bet(q,'pC',side='fav',show='favs'); bet(q,'pC',side='dog',show='dogs'); bet(q,'pC',th=5,show='5+')
e=q.pC-q.op; k=e.abs()>=3; e0=q.p-q.op; k0=e0.abs()>=3; print('bets shared',(k&k0).sum(),'new',(k&~k0).sum(),'dropped',(k0&~k).sum())
sg=np.sign(e[k]); mv=sg*(q.cl-q.op)[k]; bl=(np.sign(q.op)*(q.cl-q.op))[k]; d=mv-bl; print('move minus blind-fav move %.2f'%d.mean(),ci(q.d[k],d),'toward %d away %d same %d'%((mv>0).sum(),(mv<0).sum(),(mv==0).sum()))
d2=(np.sign(e[k])*(q.m-q.op)[k]>0)*1.-(np.sign(q.op)*(q.m-q.op)[k]>0)*1.; print('win gap vs blind',d2.mean(),ci(q.d[k],d2))
