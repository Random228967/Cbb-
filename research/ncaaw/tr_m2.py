import sys; sys.path.insert(0,'/home/claude/cbb-/research/ncaaw')
from trank_style import *
import random,time,json
DEF=dict(rho=.8,G0=4,Ga=0,home=.014,cap=0,L=0,rec=1)
def prep(y):
    g,t,nm=load(y)
    if y==2027:
        F=pd.read_csv('/tmp/tr/flags.txt',header=None,usecols=range(5),names=['gid','d','neu','per','done']).drop_duplicates('gid').set_index('gid'); g['neu']=g.gid.map(F.neu).fillna(0).astype(bool)
    ix={k:i for i,k in enumerate(t)}; return dict(g=g,t=t,nm=nm,h=g.tid_h.map(ix).values,a=g.tid_a.map(ix).values,p=g.poss.values,ph=g.pts_h.values*1.,pa=g.pts_a.values*1.,d=(g.date.values.astype('datetime64[D]')).astype(int),neu=g.neu.values if 'neu' in g else np.zeros(len(g),bool))
Y={y:prep(y) for y in(2024,2025,2026,2027)}
def fit2(q,day,pr,o,it=60):
    k=q['d']<day; h,a,p,ph,pa,neu=[q[z][k] for z in('h','a','p','ph','pa','neu')]; n=len(q['t']); mg=ph-pa
    if o['cap']: s=(ph+pa)/2; m2=o['cap']*np.tanh(mg/o['cap']); ph,pa=s+m2/2,s-m2/2
    w=np.clip(1-.01*(day-1-q['d'][k]-40),.6,1) if o['rec'] else np.ones(len(p))
    if o['L']: w=w/(1+np.maximum(0,abs(mg)-15)/o['L'])
    eh,ea=100*ph/p,100*pa/p; H=np.where(neu,0,o['home']); m=np.average(np.r_[eh,ea],weights=np.r_[w,w]) if k.any() else pr[3]; mt=np.average(p,weights=w) if k.any() else pr[4]
    add=lambda i,v:np.bincount(i,v,n); W=add(h,w)+add(a,w)+o['G0']+o['Ga']+1e-9; P=pr[:3]; Os,Ds,Ts=[x.copy() for x in P]; B=[o['G0']*x+o['Ga'] for x in P]
    for _ in range(it if k.any() else 1):
        On=(add(h,w*eh/m/(1+H)/Ds[a])+add(a,w*ea/m/(1-H)/Ds[h])+B[0])/W; Dn=(add(h,w*ea/m/(1-H)/Os[a])+add(a,w*eh/m/(1+H)/Os[h])+B[1])/W; Tn=(add(h,w*p/mt/Ts[a])+add(a,w*p/mt/Ts[h])+B[2])/W
        Os,Ds,Ts=.5*(Os+On),.5*(Ds+Dn),.5*(Ts+Tn); Os/=Os.mean();Ds/=Ds.mean();Ts/=Ts.mean()
    return [Os,Ds,Ts,m,mt]
def carry(r,t0,t1,rho):
    df=lambda x,v:(1+rho*(pd.Series(x,index=t0)-1)).reindex(t1).fillna(v).values
    return [df(r[0],.97),df(r[1],1.03),df(r[2],1.),r[3],r[4]]
def priors(o,upto):
    n=len(Y[2024]['t']); pr=[np.ones(n)]*3+[90.,70.]; o0=dict(o,G0=0,Ga=max(o['Ga'],.5)); r=fit2(Y[2024],10**6 if 0 else Y[2024]['d'].max()+1,pr,o0); 
    for y in range(2025,upto+1):
        pr=carry(r,Y[y-1]['t'],Y[y]['t'],o['rho'])
        if y==upto: return pr
        r=fit2(Y[y],Y[y]['d'].max()+1,pr,o)
def now(o):
    q=Y[2027]; r=fit2(q,q['d'].max()+1,priors(o,2027),o); return pd.DataFrame(dict(Team=[q['nm'][i] for i in q['t']],O=r[0]*r[3],D=r[1]*r[3]))
def walk2(y,o):
    q=Y[y]; pr=priors(o,y); out=[]
    for d in np.unique(q['d']):
        r=fit2(q,d,pr,o,40); k=q['d']==d; i,j=q['h'][k],q['a'][k]; pos=r[2][i]*r[2][j]*r[4]; out.append(np.c_[(r[0][i]*r[1][j]-r[0][j]*r[1][i])*r[3]*pos/100,q['ph'][k]-q['pa'][k]])
    return np.vstack(out)
X=pd.read_pickle('/tmp/v/x.pkl')[['Team','hO','hD','hB','hR']]; rs=np.random.RandomState(7); X['A']=rs.rand(len(X))<.5
sp=lambda a,b:np.corrcoef(pd.Series(a).rank(),pd.Series(b).rank())[0,1]
def match(o,sub=None):
    z=X.merge(now(o),on='Team'); z=z if sub is None else z[z.A==sub]; b=(z.O/z.D); return dict(rank=sp(b,-z.hR),O=np.corrcoef(z.O,z.hO)[0,1],D=np.corrcoef(z.D,z.hD)[0,1],err=((z.O-z.hO).abs().mean()+(z.D-z.hD).abs().mean())/2,slope=np.polyfit(z.hO-z.hD,z.O-z.D,1)[0],gap=(b.rank(ascending=False)-z.hR.rank()).abs().median())
def pred(o,ys=(2026,2027)):
    a=walk2(2025,o); s,c=np.linalg.lstsq(np.c_[a[:,0],np.ones(len(a))],a[:,1],rcond=None)[0]; return round(s,2),[round(abs(b[:,1]-s*b[:,0]-c).mean(),3) for b in(walk2(y,o) for y in ys)]
fm=lambda m:{k:round(float(v),4) for k,v in m.items()}
