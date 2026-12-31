# Dec 31 2026 (his request: test 1,000+ ideas): one row per NBA prop bet his books offered at each look. python3 ideas_build.py -> /tmp/model/prop_rows.pkl
import json, glob, gzip, os, re, unicodedata, collections, datetime as dt, numpy as np, pandas as pd
D='/tmp/od/papi_props'
pn=lambda x: re.sub(r'\s+',' ',re.sub(r'\b(jr|sr|ii|iii|iv)\b','',re.sub(r'[^a-z ]','',''.join(c for c in unicodedata.normalize('NFD',x) if not unicodedata.combining(c)).lower()))).strip()
AL={'nic claxton':'nicolas claxton','herb jones':'herbert jones','bub carrington':'carlton carrington'}; cn=lambda x: AL.get(pn(x),pn(x))
fl=lambda n: cn(' '.join(reversed([a.strip() for a in n.split(',',1)]))) if ',' in n else cn(n)
names=json.load(open(f'{D}/catalog.json'))['names']; IX=dict(P=3,R=4,A=5,T=6); MINE=('draftkings','fanduel','fanatics'); O=[]; med=lambda a: float(np.median(a))
nvu=lambda o,u: (1/u)/(1/o+1/u)
for f in sorted(glob.glob(f'{D}/2*.json.gz')):
    d=os.path.basename(f)[:10]
    if not os.path.exists(f'{D}/box/{d}.json'): continue
    bx={cn(b[2]):b for b in json.load(open(f'{D}/box/{d}.json'))}; g=json.load(gzip.open(f)); H=g['hrs']; by=collections.defaultdict(lambda: collections.defaultdict(dict))
    tip=dt.datetime.fromisoformat(g['tip'].replace('Z','+00:00'))-dt.timedelta(hours=5)
    for k,v in g['rows'].items():
        pid,s,L,b=k.split('|'); n=names.get(pid)
        if n and s in IX: by[(fl(n),s)][float(L)][b]=v
    for (p,s),LN in by.items():
        q=bx.get(p)
        if not q or not q[7]: continue
        x=q[IX[s]]; prev={}
        def at(i):   # look i: {line:{book:(o,u)}}
            return {L:{b:(v[0][i],v[1][i]) for b,v in B.items() if v[0][i] and v[1][i]} for L,B in LN.items()}
        A=[at(i) for i in range(len(H))]
        ml=[]   # most quoted US line and its no-vig Under, per look
        for o in A:
            c={L:{b:a for b,a in B.items() if b!='pinnacle'} for L,B in o.items()}; c={L:B for L,B in c.items() if B}
            if not c: ml.append((None,None,0)); continue
            L=max(c,key=lambda l:(len(c[l]),-abs(.5-med([nvu(*a) for a in c[l].values()])))); ml.append((L,med([nvu(*a) for a in c[L].values()]),len(c[L])))
        for i,h in enumerate(H[:-1]):
            for L,B in A[i].items():
                last={b:a for b,a in A[-1].get(L,{}).items() if b!='pinnacle'}; lp=A[-1].get(L,{}).get('pinnacle')
                cl=med([nvu(*a) for a in last.values()]) if len(last)>=2 else None; pin=B.get('pinnacle')
                for b in MINE:
                    if b not in B: continue
                    oth=[nvu(*a) for k,a in B.items() if k not in(b,'pinnacle')]
                    if len(oth)<2: continue
                    m=med(oth); own=[nvu(*A[j][L][b]) for j in range(i) if b in A[j].get(L,{})]; mk0=[med([nvu(*a) for k,a in A[j][L].items() if k not in(b,'pinnacle')]) for j in range(i) if len([k for k in A[j].get(L,{}) if k not in(b,'pinnacle')])>=2]
                    nx=A[i+1].get(L,{}).get(b)
                    for sd,j in(('O',0),('U',1)):
                        pr=B[b][j]
                        if not 1.25<=pr<=5: continue
                        P=lambda u: (u if sd=='U' else 1-u); w=0.0 if x==L else (pr-1 if (x<L)==(sd=='U') else -1.0)
                        O.append((g['id'],d,tip.hour+tip.minute/60,h,s,sd,b,L,pr,len(oth),P(m)*pr-1,(P(nvu(*pin))*pr-1) if pin else np.nan,(max(oth)-min(oth)),
                          (P(m)-P(mk0[0])) if mk0 else np.nan,(P(nvu(*B[b]))-P(own[0])) if own else np.nan,(ml[i][0]-L) if ml[i][0] is not None else np.nan,1/B[b][0]+1/B[b][1]-1,
                          (P(cl)*pr-1) if cl else np.nan,(P(nvu(*lp))*pr-1) if lp else np.nan,w,(nx[j] if nx else np.nan),(P(cl)*nx[j]-1) if (cl and nx) else np.nan,(0.0 if x==L else (nx[j]-1 if (x<L)==(sd=='U') else -1.0)) if nx else np.nan,p))
C='gid day tiphr hrs stat side book line price nother edge_us edge_pin spread_us move_us move_own line_gap hold clv clv_pin pnl nprice nclv npnl player'.split()
df=pd.DataFrame(O,columns=C); df.to_pickle('/tmp/model/prop_rows.pkl'); print(df.shape,df.gid.nunique()); print(df[['clv','clv_pin','pnl','nclv','npnl']].mean(), df.groupby('book').size())
