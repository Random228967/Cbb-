import sys,os,pickle,json,math,collections,datetime as dt,numpy as np
sys.path.insert(0,'/tmp/bt'); os.chdir('/tmp/bt'); from smallconf import fit,Phi,imp,dec,MEAC
E=pickle.load(open('games.pkl','rb')); D=lambda s:dt.datetime.strptime(s,'%Y%m%d')
dk=lambda e:e.get('bk',{}).get('draftkings',{})
prior={'teams':{},'hca':3.,'mu2':145.}; P=[]; info={}
for s in(2024,2025,2026,2027):
    G=sorted([e for e in E if e['s']==s],key=lambda e:e['day'])
    row=lambda e:[e['day'],e['hid'],e['aid'],e['neutral'],e['hs'],e['as_'],(dk(e).get('sc') or[None])[0],(dk(e).get('tc') or[None])[0]]
    R=[row(e) for e in G]
    # conferences = connected groups of conference games
    par={}
    def f(x):
        par.setdefault(x,x)
        while par[x]!=x: x=par[x]
        return x
    for e in G:
        if e['conf'] and not(e['stype'] not in(2,3)): par[f(e['hid'])]=f(e['aid'])
    if s==2027:   # only a month of league games so far: reuse last season's groups for teams not yet linked
        for t,c in last.items(): par.setdefault(t,t)
        by=collections.defaultdict(list)
        for t,c in last.items(): by[c].append(t)
        cf={t:c for t,c in last.items()}
    else: cf={t:f(t) for t in par}
    last=dict(cf)
    st=collections.defaultdict(list)
    for e in G:
        l=(dk(e).get('sc') or[None])[0]
        if not e['conf'] and l is not None and e['day']<=f'{s-1}1231': st[e['hid']].append(-l); st[e['aid']].append(l)
    C=collections.defaultdict(list)
    for t,v in st.items():
        if t in cf: C[cf[t]].append(np.mean(v))
    M={c:np.mean(v) for c,v in C.items() if len(v)>=5}; med=np.median(list(M.values())); small={c for c,m in M.items() if m<med}
    mc=collections.Counter(cf.get(t) for t in MEAC); info[s]=dict(confs=len(M),sizes=sorted(collections.Counter(cf.values()).values())[-5:],small=len(small),meac=mc.most_common(2),meac_small=mc.most_common(1)[0][0] in small)
    for day in sorted({e['day'] for e in G}):
        T=[e for e in G if e['day']==day and e['conf'] and cf.get(e['hid']) in small and cf.get(e['hid'])==cf.get(e['aid'])]
        if not T: continue
        cut=(D(day)-dt.timedelta(2)).strftime('%Y%m%d'); tr=[r for r in R if r[0]<=cut]
        if not tr: continue
        pred,cnt=fit(tr,prior)
        for e in T:
            if min(cnt.get(e['hid'],0),cnt.get(e['aid'],0))<5 or not dk(e).get('so'): continue
            m,t=pred(e['hid'],e['aid'],e['neutral']); P.append(dict(s=s,day=day,id=e['id'],h=e['h'],a=e['a'],meac=e['hid'] in MEAC and e['aid'] in MEAC,m=m,t=t,mar=e['hs']-e['as_'],tot=e['hs']+e['as_'],**{k:dk(e).get(k) for k in('so','sc','to','tc')},pin=e['bk'].get('pinnacle')))
    pred,_=fit(R,prior); ids={r[1] for r in R}|{r[2] for r in R}; h=pred('_x','_y',False)[0]; mu=pred('_x','_y',True)[1]
    prior={'teams':{t:[.9*pred(t,'_x',True)[0],.9*(pred(t,'_x',True)[1]-mu)] for t in ids},'hca':h,'mu2':mu}
    if s==2026:
        q=json.load(open('smallconf_prior.json')); K=[t for t in q['teams'] if t in prior['teams']]
        print('prior check: hca',round(h,2),q['hca'],'mu',round(mu,1),q['mu2'],'max/mean team diff',[round(f(abs(prior['teams'][t][0]-q['teams'][t][0]) for t in K),2) for f in(max,lambda x:np.mean(list(x)))],len(K))
print(info); pickle.dump(P,open('preds.pkl','wb')); print(collections.Counter(p['s'] for p in P))
