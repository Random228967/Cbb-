import json,gzip,glob,os,re,unicodedata,collections,numpy as np,pandas as pd
D='/tmp/od/papi_props'; src=open('/tmp/cbb/research/model_study/season_bt.py').read()
pn=lambda x: re.sub(r'\s+',' ',re.sub(r'\b(jr|sr|ii|iii|iv)\b','',re.sub(r'[^a-z ]','',''.join(c for c in unicodedata.normalize('NFD',x) if not unicodedata.combining(c)).lower()))).strip()
AL={'nic claxton':'nicolas claxton','herb jones':'herbert jones','bub carrington':'carlton carrington'}; cn=lambda x: AL.get(pn(x),pn(x)); fl=lambda n: cn(' '.join(reversed([a.strip() for a in n.split(',',1)]))) if ',' in n else cn(n)
IX=dict(P=0,R=1,A=2,T=3); MY=('draftkings','fanduel','fanatics'); med=np.median
names=json.load(open(f'{D}/catalog.json'))['names']; R=[]; ngames=0; seen=collections.Counter()
for f in sorted(glob.glob(f'{D}/2*.json.gz')):
    d=os.path.basename(f)[:10]
    if not os.path.exists(f'{D}/box/{d}.json'): continue
    g=json.load(gzip.open(f)); bx={cn(b[2]):b for b in json.load(open(f'{D}/box/{d}.json'))}; ngames+=1; by=collections.defaultdict(dict)
    for k,v in g['rows'].items():
        pid,s,L,b=k.split('|'); n=names.get(pid); seen[b]+=1
        if n and s in IX: by[(fl(n),s)].setdefault(float(L),{})[b]=v
    H=g['hrs']; I=[i for i,h in enumerate(H) if 1<=h<=6]
    if not I: continue
    i=min(I,key=lambda i:abs(H[i]-3))
    for (p,s),LN in by.items():
        o={L:{b:(v[0][i],v[1][i]) for b,v in B.items() if v[0][i] and v[1][i]} for L,B in LN.items()}; us={L:{b:v for b,v in c.items() if b!='pinnacle'} for L,c in o.items()}; us={L:c for L,c in us.items() if len(c)>=4}
        if not us: continue
        q=bx.get(p); 
        for L,c in us.items():
            nv=lambda v:(1/v[0])/(1/v[0]+1/v[1])
            pin=o[L].get('pinnacle')
            if L<3 and s!='T': continue
            for b in MY:
                if b not in c: continue
                oth=[nv(v) for k,v in c.items() if k!=b]
                for j in(0,1):
                    pr=c[b][j]; m=float(med(oth)); m=m if j==0 else 1-m; pp=None
                    if pin: pp=nv(pin); pp=pp if j==0 else 1-pp
                    fair=min(m,pp) if pp is not None else m
                    if not 1.5<=pr<=2.5: continue
                    x=q[3+IX[s]] if q and q[7] else None
                    R.append((d,g['id'],b,p,s,L,j,pr,fair,fair*pr-1,pp is not None,None if x is None else (.5 if x==L else float((x>L)==(j==0)))))
X=pd.DataFrame(R,columns='day game book player stat line side dec p ev pin w'.split()); X.to_pickle('/tmp/model/props_b2.pkl'); print('games',ngames,'days',X.day.nunique(),X.day.min(),X.day.max(),'prices',len(X)); print(seen.most_common(12))
mid=sorted(X.day.unique())[X.day.nunique()//2]
def run(Y,t,k=1):
    Y=Y[Y.w.notna()].sort_values('ev',ascending=False); Y=Y.drop_duplicates(['day','book','player']).groupby(['day','book']).head(k)
    out=[]
    for nm,g in(('1st half',Y[Y.day<mid]),('2nd half',Y[Y.day>=mid]),('all',Y)):
        a=[]
        for b in(0,.3,.5):
            pnl=np.where(g.w==1,(g.dec-1)*(1+b),np.where(g.w==.5,0,-1)); dd=pd.Series(pnl,index=g.day.values).groupby(level=0).sum(); nd=len(dd); se=(dd-dd.mean()).std()*nd**.5/len(g); e=(g.p*(1+(g.dec-1)*(1+b))-1).mean(); a.append(f'{int(b*100)}%: {100*pnl.mean():+.1f}% ±{164.5*se:.1f} (exp {100*e:+.1f}%)')
        out.append(f'  {nm:9} n={len(g):4} win {(g.w==1).mean():.3f} | '+' | '.join(a))
    print('\n'+t+'\n'+'\n'.join(out))
run(X,'B2 best single per book per day'); run(X,'top 3 per book per day (bigger sample)',3)
W=X[(X.dec<=1+100/140)]; run(W,'WIN-OFTEN -200..-140, best single'); run(W,'WIN-OFTEN top 3',3); run(X[X.pin],'only when Pinnacle posts it',3); run(X[X.stat!='T'],'no threes',3)
# control: average prop
run(X.sample(frac=1,random_state=1).assign(ev=0),'control: random props',3)
