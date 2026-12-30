# UB1 (Dec 30 2026): blind NBA prop Unders at the last look. Rule in EXPLORATION_LOG. python3 research/model_study/prop_unders.py
import sys, json, glob, gzip, os, collections, numpy as np
sys.argv=['x']; sys.path.insert(0,'research/model_study')
import re, unicodedata
D='/tmp/od/papi_props'
pn=lambda x: re.sub(r'\s+',' ',re.sub(r'\b(jr|sr|ii|iii|iv)\b','',re.sub(r'[^a-z ]','',''.join(c for c in unicodedata.normalize('NFD',x) if not unicodedata.combining(c)).lower()))).strip()
AL={'nic claxton':'nicolas claxton','herb jones':'herbert jones','bub carrington':'carlton carrington'}; cn=lambda x: AL.get(pn(x),pn(x))
fl=lambda n: cn(' '.join(reversed([a.strip() for a in n.split(',',1)]))) if ',' in n else cn(n)
names=json.load(open(f'{D}/catalog.json'))['names']; IX=dict(P=3,R=4,A=5,T=6); MINE=('draftkings','fanduel','fanatics'); Q=[]
for f in sorted(glob.glob(f'{D}/2*.json.gz')):
    d=os.path.basename(f)[:10]
    if not os.path.exists(f'{D}/box/{d}.json'): continue
    bx={cn(b[2]):b for b in json.load(open(f'{D}/box/{d}.json'))}; g=json.load(gzip.open(f)); by=collections.defaultdict(dict)
    for k,v in g['rows'].items():
        pid,s,L,b=k.split('|'); n=names.get(pid)
        if n and b!='pinnacle' and s in IX and v[0][-1] and v[1][-1]: by[(fl(n),s)].setdefault(float(L),{})[b]=(v[0][-1],v[1][-1])
    for (p,s),o in by.items():
        q=bx.get(p)
        if not q or not q[7]: continue
        nu=lambda c: float(np.median([(1/a[1])/(1/a[0]+1/a[1]) for a in c.values()]))
        L=max(o,key=lambda l:(len(o[l]),-abs(.5-nu(o[l])))); c=o[L]
        if len(c)<4 or q[IX[s]]==L: continue
        my=[c[b][1] for b in MINE if b in c]; u=q[IX[s]]<L; Q.append((g['id'],d,s,L,u,nu(c),(max(my)-1 if u else -1) if my else None))
rng=np.random.default_rng(0)
def show(n,S):
    G=collections.defaultdict(list)
    for a in S: G[a[0]].append((a[4]-a[5],a[6]))
    if len(G)<5: print(f'{n:26s} n={len(S)} too few'); return
    G=list(G.values()); r=[[],[]]
    for _ in range(1000):
        z=[x for i in rng.integers(0,len(G),len(G)) for x in G[i]]; r[0].append(np.mean([x[0] for x in z])); r[1].append(np.mean([x[1] for x in z if x[1] is not None]))
    pc=lambda v: '[%+.1f, %+.1f]'%tuple(100*np.percentile(v,[5,95])); m=[a[6] for a in S if a[6] is not None]
    print(f'{n:26s} n={len(S)} games={len(G)} Under won {100*np.mean([a[4] for a in S]):.1f}% priced {100*np.mean([a[5] for a in S]):.1f}% diff {100*np.mean([a[4]-a[5] for a in S]):+.1f} {pc(r[0])} | profit at best of his books {100*np.mean(m):+.1f}% {pc(r[1])} n={len(m)}')
P=[('to Nov 30, 2026',lambda a:a[1]<'2026-12-01'),('Dec 1 on',lambda a:a[1]>='2026-12-01'),('  Dec 1-20 only',lambda a:'2026-12-01'<=a[1]<'2026-12-21')]
for n,fn in P: show(n,[a for a in Q if fn(a)])
print('-- description, all dates'); 
for s in 'PRAT': show(s,[a for a in Q if a[2]==s])
for lo,hi in((0,3),(3,8),(8,15),(15,99)): show(f'line {lo} to {hi}',[a for a in Q if lo<=a[3]<hi])
