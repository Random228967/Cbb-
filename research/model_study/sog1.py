# SOG1 (Jan 1 2027): when does the opening NHL shots price pay? Rule in EXPLORATION_LOG. Usage: sog1.py <folder with espn_props.json.gz, live_mu.csv.gz>
import sys,gzip,json,csv,math,collections,datetime as dt,numpy as np
sys.path.insert(0,'auto'); import nhl_sog as n
F=sys.argv[1]; d=json.load(gzip.open(F+'/espn_props.json.gz')); N=d['N']
AB={'LA':'LAK','NJ':'NJD','SJ':'SJS','TB':'TBL','UTAH':'UTA'}
MU=collections.defaultdict(list); last={}; B2B={}
for r in csv.DictReader(gzip.open(F+'/live_mu.csv.gz','rt')): MU[(r['d'],r['t'])].append(r)
for r in csv.DictReader(gzip.open(F+'/feat.csv.gz','rt')): B2B[(r['d'],r['pid'])]=r
td=sorted(MU); play=set(td)
ts=lambda s:dt.datetime.fromisoformat(s.replace('Z','+00:00'))
G=collections.defaultdict(list)
for r in d['rows']:
    if r[5]=='100' and r[0]>'20261001': G[(r[0],r[1],r[6])].append(r)
def inv(p,line):   # expected shots that give this chance of the over
    lo,hi=.05,12
    for _ in range(50):
        m=(lo+hi)/2
        if n.p_over(m,line)<p: lo=m
        else: hi=m
    return m
rows=[]; miss=0
for (day,ev,a),v in G.items():
    if len(v)!=2 or v[0][8]!=v[1][8] or v[0][10]!=v[1][10] or not v[0][8] or not v[0][10]: miss+=1; continue
    nm=n.fold(N.get(a,'?')); iso=f'{day[:4]}-{day[4:6]}-{day[6:]}'; h,w=[AB.get(x,x) for x in v[0][3:5]]
    c=[(t,x) for t in (h,w) for x in MU.get((iso,t),[])]
    X=[x for t,x in c if n.fold(x['name'])==nm] or [x for t,x in c if n.fold(x['name']).split(' ',1)[-1]==nm.split(' ',1)[-1] and n.fold(x['name'])[0]==nm[0]] or [x for t,x in c if n.sub(n.fold(x['name']),nm)]
    if len(X)!=1: miss+=1; continue
    x=X[0]; 
    try: l0,o0,u0,l1,o1,u1=float(v[0][8]),n.amer(v[0][9]),n.amer(v[1][9]),float(v[0][10]),n.amer(v[0][11]),n.amer(v[1][11])
    except Exception: miss+=1; continue
    if None in (o0,u0,o1,u1) or l0%1!=.5 or l1%1!=.5: miss+=1; continue
    upd=[ts(q[12]) for q in v if q[12]]; st=ts(v[0][2]); late=not upd or max(upd)>st; f=B2B.get((iso,x['pid']),{})
    m0,m1=n.shin(o0,u0),n.shin(o1,u1); cl=m1 if l1==l0 else n.p_over(inv(m1,l1),l0); mu=float(x['mu'])
    y=(dt.date.fromisoformat(iso)-dt.timedelta(1)).isoformat()
    rows.append(dict(d=iso,g=ev,p=x['pid'],l0=l0,o0=o0,u0=u0,m0=m0,l1=l1,o1=o1,u1=u1,m1=m1,cl=cl,mu=mu,s=float(x['shots']),late=late,h=x['h']=='1',pos=f.get('pos','?'),f=f,b2b=(y,x['t']) in play,lead=(st-min(upd)).total_seconds()/3600 if upd else None))
print('players priced',len(rows),'left out',miss,'| last price stamped after puck drop',sum(r['late'] for r in rows),'| line moved',sum(r['l0']!=r['l1'] for r in rows))
def bet(r,lo,o,u,m,ed=.02,tr=.5):
    mod=n.p_over(r['mu'],lo)
    if abs(mod-m)>.18: return None
    f=1/(1+math.exp(-(n.lgt(m)+tr*(n.lgt(mod)-n.lgt(m))))); B=None
    for s,pr,x in (('O',o,f),('U',u,1-f)):
        e=x*n.dec(pr)-1
        if e>=ed and abs(pr)<=190 and (B is None or e>B['e']): w=(r['s']>lo)==(s=='O'); c=r['cl'] if s=='O' else 1-r['cl']; B=dict(r=r,g=r['g'],s=s,pr=pr,e=e,w=w,pnl=n.dec(pr)-1 if w else -1,clv=None if r['late'] else c*n.dec(pr)-1)
    return B
rng=np.random.default_rng(1)
def ci(B,k):
    g=collections.defaultdict(list); [g[b['g']].append(b[k]) for b in B if b[k] is not None]
    if not g: return 'n/a'
    a=np.array([(sum(v),len(v)) for v in g.values()],float); i=rng.integers(0,len(a),(2000,len(a))); z=a[i].sum(1); q=np.percentile(z[:,0]/z[:,1],[5,95]); return f'{100*a[:,0].sum()/a[:,1].sum():+.1f}% [{100*q[0]:+.1f},{100*q[1]:+.1f}] n={int(a[:,1].sum())}'
def show(t,B):
    w=sum(b['w'] for b in B); print(f"  {t:26s} {w}-{len(B)-w} win {100*w/max(1,len(B)):.1f}% | result {ci(B,'pnl')} | value vs last {ci(B,'clv')}")
CUT='2026-12-15'; S=dict(early=[r for r in rows if r['d']<CUT],later=[r for r in rows if r['d']>=CUT])
if __name__=='__main__':
    for k,R in S.items():
        print('==',k,len({r['d'] for r in R}),'days',len({r['g'] for r in R}),'games'); O=[b for r in R if (b:=bet(r,r['l0'],r['o0'],r['u0'],r['m0']))]
        show('first price, base 2%',O); show('blind over',[dict(g=r['g'],w=r['s']>r['l0'],pnl=n.dec(r['o0'])-1 if r['s']>r['l0'] else -1,clv=None if r['late'] else r['cl']*n.dec(r['o0'])-1) for r in R]); show('blind under',[dict(g=r['g'],w=r['s']<r['l0'],pnl=n.dec(r['u0'])-1 if r['s']<r['l0'] else -1,clv=None if r['late'] else (1-r['cl'])*n.dec(r['u0'])-1) for r in R])
        show('LAST price, base 2%',[b for r in R if not r['late'] and (b:=bet(r,r['l1'],r['o1'],r['u1'],r['m1']))])
        for e in (.04,.06): show(f'edge {e:.0%}+',[b for b in O if b['e']>=e])
        for s in 'OU': show('side '+s,[b for b in O if b['s']==s])
        for a,z in ((1,2),(2,3),(3,9)): show(f'line {a}.5'+('+' if z==9 else ''),[b for b in O if a<b['r']['l0']<z])
        for q in 'FD': show('pos '+q,[b for b in O if b['r']['pos']==q])
        show('home',[b for b in O if b['r']['h']]); show('back-to-back',[b for b in O if b['r']['b2b']])
        show('line or price moved',[b for b in O if (b['r']['o0'],b['r']['l0'])!=(b['r']['o1'],b['r']['l1'])])
