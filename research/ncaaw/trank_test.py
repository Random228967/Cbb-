import sys; sys.path.insert(0,'/home/claude/cbb-/research/ncaaw')
from trank_style import *
import trank_style as TS, math, collections
RHO,G0=.8,4
def chain(y0,y1):
    pr=None
    for y in range(y0,y1):
        g,t,nm=load(y); r=fit(g,t,g.date.max(),pr,G0 if pr else 0); pr=as_prior(r,t,RHO)
    return pr
def w2(years):   # current margins-only model, frozen settings
    k0,k1,ca,cap,h=.45,.05,1.0,100,3; R=collections.defaultdict(float); o={}
    for y in years:
        g,_,_=load(y); n=collections.Counter(); m=sum(R.values())/max(1,len(R)) if R else 0
        for t in list(R): R[t]=(R[t]-m)*ca
        for d,G in g.groupby('date'):
            up=[]
            for r in G.itertuples():
                p=R[r.tid_h]-R[r.tid_a]+h; o[r.gid]=p; e=cap*math.tanh((r.pts_h-r.pts_a-p)/cap)
                for t,s in((r.tid_h,1),(r.tid_a,-1)): up.append((t,s*(k1+(k0-k1)*math.exp(-n[t]/6))*e))
            for t,v in up: R[t]+=v;n[t]+=1
    return o
o25,*_=walk(2025,chain(2024,2025),G0); s,c=np.linalg.lstsq(np.c_[o25.raw,np.ones(len(o25))],o25.m,rcond=None)[0]; tb=(o25.t-o25.tot).mean(); print('points scale %.3f home %.2f total shift %.2f'%(s,c,tb))
W=w2((2024,2025,2026,2027)); P=[]
for y in(2026,2027):
    o,*_=walk(y,chain(2024,y),G0); o['p']=s*o.raw+c; o['w']=o.gid.map(W); o['y']=y; P.append(o)
    q=o; e1,e2=abs(q.m-q.p),abs(q.m-q.w); d=(e1-e2); print(y,'n',len(q),'miss new %.2f old %.2f'%(e1.mean(),e2.mean()),'diff %.2f +-%.2f'%(d.mean(),1.645*d.std()/len(d)**.5),'winner new %.3f old %.3f'%(((q.p>0)==(q.m>0)).mean(),((q.w>0)==(q.m>0)).mean()),'total miss %.2f (no-skill %.2f)'%(abs(q.t-q.tot-tb).mean(),abs(q.t-q.t.mean()).mean()))
A=pd.concat(P); A.to_pickle('pred.pkl')
# Dec games: outside model + DraftKings
G={};X=[l.rstrip('\n').split('|') for l in open('/tmp/lg/w/w.txt')]
fl=lambda s:0.0 if s in('EVEN','PK') else float(s)
idx=collections.defaultdict(list)
for x in X:
    if x[0]=='G' and x[7]=='1': G[int(x[2])]=x; idx[x[1],x[5],x[6]].append(int(x[2]))
ext={}
for x in X:
    if x[0]=='P' and x[9]:
        a,b=x[9].split('-'); v=idx.get((x[1],a,b),[])
        if len(v)==1: ext[v[0]]=float(x[5])-float(x[6])
A['ext']=A.gid.map(ext); A['op']=[(-fl(G[g][10]) if g in G and G[g][10] else np.nan) for g in A.gid]; A['cl']=[(-fl(G[g][11]) if g in G and G[g][11] else np.nan) for g in A.gid]
q=A.dropna(subset=['ext']); print('Dec games all three models n',len(q),{k:round(abs(q.m-q[k]).mean(),2) for k in('p','w','ext')})
q=A.dropna(subset=['cl','op']); print('lined n',len(q),{k:round(abs(q.m-q[k]).mean(),2) for k in('p','w','op','cl')}); q=q.dropna(subset=['ext']); print('lined+ext n',len(q),{k:round(abs(q.m-q[k]).mean(),2) for k in('p','w','ext','op','cl')})
bl=(q.p+q.ext)/2; print('avg new+ext',round(abs(q.m-bl).mean(),2),'new+old',round(abs(q.m-(q.p+q.w)/2).mean(),2))
