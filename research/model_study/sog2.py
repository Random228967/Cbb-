import sys;sys.argv=['x',sys.argv[1]];sys.path.insert(0,'research/model_study');sys.path.insert(0,'auto')
from sog1 import *
import zoneinfo
r0=[x for x in rows if x['f'].get('mu')]
import statistics as st
k=[float(x['f']['mu']) for x in r0]; q=[x['mu'] for x in r0]; print('projection without teammates: n',len(r0),'mean',round(st.mean(k),3),'vs',round(st.mean(q),3),'corr',round(np.corrcoef(k,q)[0,1],4)); sc=sum(x['mu'] for x in r0)/sum(k)
A=[dict(x,mu=float(x['f']['mu'])) for x in r0]
import csv
# full: base signals minus teammates: recompute from live by removing nothing available -> use feat mu (no signals at all)
for nm,R in (('same projection',r0),('NO teammate knowledge',A)):
    for t,f in (('early',lambda d:d<CUT),('later',lambda d:d>=CUT),('all',lambda d:1)):
        X=[x for x in R if f(x['d'])]
        show(f'{nm[:12]} {t} 2%',[b for r in X if (b:=bet(r,r['l0'],r['o0'],r['u0'],r['m0']))])
def bet2(r):
    mod=n.p_over(r['mu'],r['l0']); m=r['m0']
    if abs(mod-m)>.18: return None
    return bet(dict(r),r['l0'],r['o0'],r['u0'],m,.032,None)
import math
def bl(r,ed=.032):
    mod=n.p_over(r['mu'],r['l0']); m=r['m0']
    if abs(mod-m)>.18: return None
    f=n.blend(m,mod);B=None
    for s,pr,x in (('O',r['o0'],f),('U',r['u0'],1-f)):
        e=x*n.dec(pr)-1
        if e>=ed and abs(pr)<=190 and (B is None or e>B['e']): w=(r['s']>r['l0'])==(s=='O'); c=r['cl'] if s=='O' else 1-r['cl']; B=dict(r=r,g=r['g'],s=s,pr=pr,e=e,w=w,pnl=n.dec(pr)-1 if w else -1,clv=None if r['late'] else c*n.dec(pr)-1)
    return B
for nm,R in (('unfitted, same proj',r0),('unfitted, no teammates',A)): show(nm,[b for r in R if (b:=bl(r))])
raw={}
for x in d['rows']:
    if x[5]=='100' and x[12]: raw.setdefault((x[1],x[6]),[]).append(ts(x[12]))
O=[b for r in A if (b:=bet(r,r['l0'],r['o0'],r['u0'],r['m0']))]
inv_={}
for (day,ev,a),v in G.items(): inv_[(ev,n.fold(N.get(a,'?')))]=max([ts(q[12]) for q in v if q[12]],default=None)
nmz={r['p']:None for r in rows}
pn={x['pid']:n.fold(x['name']) for L in MU.values() for x in L}
Z=zoneinfo.ZoneInfo('America/New_York'); B=collections.defaultdict(list)
for b in O:
    t=inv_.get((b['g'],pn[b['r']['p']]))
    if not t: B['?'].append(b); continue
    e=t.astimezone(Z); day=dt.date.fromisoformat(b['r']['d'])
    if b['r']['late']: k='4 after puck drop'
    elif e.date()<day: k='0 day before'
    elif e.hour<7: k='1 before 7 AM'
    elif e.hour<12: k='2 7 AM to noon'
    else: k='3 after noon'
    B[k].append(b)
for k in sorted(B): show('last change '+k,B[k])
Dd=collections.Counter(b['r']['d'] for b in O); print('bets a day',round(len(O)/len({r['d'] for r in A}),1))
