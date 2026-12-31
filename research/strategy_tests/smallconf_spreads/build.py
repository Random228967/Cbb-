import gzip,json,glob,re,unicodedata,collections,difflib,pickle,datetime as dt
O='/tmp/oddsdata/'
def season(d): y=int(d[:4]); return y+1 if int(d[4:6])>=9 else y
def nm(s):
    s=unicodedata.normalize('NFKD',s).encode('ascii','ignore').decode().lower().replace("'",'').replace('st.','state' ) ; return re.sub(r'[^a-z0-9 ]',' ',s)
E=[];seen=set()
for f in sorted(glob.glob(O+'research/espn2/ncaab/*')):
    for l in gzip.open(f,'rt'):
        g=json.loads(l)
        if g['id'] in seen or g['home'].get('score') is None: continue
        seen.add(g['id']); E.append(dict(id=g['id'],day=g['day'],hid=str(g['home']['id']),aid=str(g['away']['id']),h=g['home']['name'],a=g['away']['name'],hs=int(g['home']['score']),as_=int(g['away']['score']),neutral=bool(g['neutral']),conf=bool(g['conf']),stype=g['stype'],s=season(g['day'])))
S=collections.defaultdict(list); have=set()
for d in('sbr2/ncaa-basketball','sbr'):
    for f in sorted(glob.glob(O+d+'/*')):
        ym=f[-15:-9]
        if ym in have and d=='sbr': continue
        have.add(ym)
        if ym<'202311': continue
        for l in gzip.open(f,'rt'):
            g=json.loads(l)
            if g.get('hs') is not None: S[g['day']].append(g)
sim=lambda a,b:difflib.SequenceMatcher(None,nm(a),nm(b)).ratio()
n=0; rev=0
for e in E:
    d0=dt.datetime.strptime(e['day'],'%Y%m%d'); best=(0,None,0)
    for k in(0,-1,1):
        for g in S.get((d0+dt.timedelta(k)).strftime('%Y%m%d'),[]):
            for r,(x,y) in enumerate(((g['hs'],g['as']),(g['as'],g['hs']))):
                if (x,y)==(e['hs'],e['as_']):
                    hh,aa=(g['home'],g['away']) if r==0 else (g['away'],g['home']); q=min(sim(e['h'],hh),sim(e['a'],aa))
                    if q>best[0]: best=(q,g,r)
    if best[1] and best[0]>.6:
        g,r=best[1],best[2]; n+=1; rev+=r; e['bk']={}
        for b,v in g['books'].items():
            o={}
            for k in('so','sc'):
                x=v.get(k)
                if x and x.get('hs') is not None: o[k]=(x['hs'],x['hp'],x['ap']) if r==0 else (-x['hs'],x['ap'],x['hp'])
            for k in('to','tc'):
                x=v.get(k)
                if x and x.get('t') is not None: o[k]=(x['t'],x['op'],x['up'])
            e['bk'][b]=o
c=collections.Counter(e['s'] for e in E); m=collections.Counter(e['s'] for e in E if e.get('bk',{}).get('draftkings',{}).get('so')); print('games',dict(c),'\nwith DK opener',dict(m),'reversed',rev)
pickle.dump(E,open('/tmp/bt/games.pkl','wb'))
