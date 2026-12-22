import pickle,random,collections,sys
R=pickle.load(open('/tmp/ps1.pkl','rb')); random.seed(5)
def first(F):   # one bet per game/player/stat/side: first snapshot that qualifies, best price
    o={}
    for r in R:
        if F(r):
            k=(r[0],r[2],r[3],r[6]); q=o.get(k)
            if q is None or r[7]>q[7] or (r[7]==q[7] and r[9]>q[9]): o[k]=r
    return list(o.values())
def st(B):
    if not B: return 'n=0'
    c=[b[12] for b in B if b[12] is not None]; return f"n={len(B):5d} W {100*sum(b[13]>0 for b in B)/max(1,sum(b[13]!=0 for b in B)):.1f}% ROI {100*sum(b[13] for b in B)/len(B):+6.1f}% claim {100*sum(b[9] for b in B)/len(B):+5.1f}% vsclose {100*sum(c)/max(1,len(c)):+5.1f}%"
def line(n,F):
    B=first(F); print(f"{n:42s} EXP {st([b for b in B if b[1]<'2026-11-22'])} | CHK {st([b for b in B if b[1]>='2026-11-22'])}")
ok=lambda r:r[8]>=1.4 and r[8]<=4 and .4<r[7]<=10
for t in(.0,.02,.03,.05,.08,.12): line(f'edge>={t:.0%}',lambda r:ok(r) and r[9]>=t)
for t in(.02,.03,.05): line(f'same line, edge>={t:.0%} (3+ books)',lambda r:ok(r) and r[10] is not None and r[10]>=t)
for t in(.02,.05,.08): line(f'better line than median, edge>={t:.0%}',lambda r:ok(r) and r[11]>=.99 and r[9]>=t)
for b in('draftkings','fanduel','fanatics'): line(f'{b} edge>=3%',lambda r:ok(r) and r[4]==b and r[9]>=.03)
for s in'PRAT': line(f'stat {s} edge>=3%',lambda r:ok(r) and r[3]==s and r[9]>=.03)
for z in(0,1): line(f'{"Under" if z else "Over"} edge>=3%',lambda r:ok(r) and r[6]==z and r[9]>=.03)
for a,z in((5,10),(2,4),(.4,1.6)): line(f'{a}-{z}h edge>=3%',lambda r:ok(r) and a<=r[7]<=z and r[9]>=.03)
for c in('pinnacle','draftkings','fanduel','betmgm','caesars','betrivers','fanatics'): line(f'ref {c} edge>=3%',lambda r:ok(r) and r[15].get(c,-9)>=.03)
