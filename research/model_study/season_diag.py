# S1 follow-up diagnostics (Dec 21 2026, written after seeing S1a): look time, value vs the same-line close, projection stamps. Needs /tmp/sp/papi_props.
import sys,io,contextlib
sys.path.insert(0,__import__('os').path.dirname(__import__('os').path.abspath(__file__))); sys.argv=['x','/tmp/sp/papi_props','2026-10-20','2026-12-12']
import season_bt as S, json, collections
B=S.bets
print('-- by hours before tip at first qualifying look')
for a,z in((6,10.1),(3,6),(1,3),(.4,1)): S.show(f'{a}-{z} h',[b for b in B if a<=b['h']<z])
print('-- does the line move our way afterwards? market prob for our side at last snapshot, same line')
by={g['id']:g for d,g in S.games}; idx=collections.defaultdict(dict)
nm=S.names
for d,g in S.games:
    for k,v in g['rows'].items():
        pid,s,L,b=k.split('|'); n=nm.get(pid)
        if n and b!='pinnacle': idx[(g['id'],S.fl(n),s,float(L))][b]=v
def clo(b):
    c=idx.get((b['g'],b['p'],b['s'],b['L']),{}); i=len(by[b['g']]['hrs'])-1
    u=[(1/v[0][i])/(1/v[0][i]+1/v[1][i]) for v in c.values() if v[0][i] and v[1][i]]
    if len(u)<2: return None
    m=S.med(u); return m if b['side']=='O' else 1-m
for n,G in(('all',B),('within 5%',[b for b in B if b['ev']>=-.05]),('within 2%',[b for b in B if b['ev']>=-.02])):
    c=[(b['g'],clo(b)*b['pr']-1,clo(b)-b['pm']) for b in G if clo(b)]
    a,z=S.ci([(x[0],x[1]) for x in c]); print(f"{n}: same-line close n={len(c)} of {len(G)}: value vs close {100*sum(x[1] for x in c)/len(c):+.1f}% [{100*a:+.1f},{100*z:+.1f}], market moved to us {100*sum(x[2] for x in c)/len(c):+.2f} pts")
print('-- stamp of the projections used')
st={d:json.load(open(f'/tmp/sp/papi_props/fp/{d}.json'))['updated'] for d in {b['d'] for b in B}}
import datetime as dt
late=lambda b: (st[b['d']]/86400-dt.date.fromisoformat(b['d']).toordinal()+719163)>2
S.show('projection file re-stamped 2+ days later',[b for b in B if late(b)]); S.show('stamped same night',[b for b in B if not late(b)])
