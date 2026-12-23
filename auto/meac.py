# MEAC specialist tracker (user-approved Dec 21 2026). PAPER TEST ONLY: never bets, never alerts, never in the bet list.
# Free data only: ESPN scores + DraftKings line, Pinnacle archive (odds-data branch), ESPN box scores, Google News headlines. 0 Odds API credits.
# Our line = the walk-forward score ratings in research/ownline/ratings.py (same math), refit on every run from this season's finished games.
# PRE-REGISTERED (before any result): a paper pick is logged ONCE per market for a MEAC-vs-MEAC game, the first time this script sees a DraftKings
#   line with |our spread - DK spread| >= 2 or |our total - DK total| >= 3, at that line and price. Non-league games show our line but log no picks.
#   Measure: points gained vs the DraftKings close (clv_pts). Win-loss is secondary (about 60 league games a season is too few).
#   Real money is only PROPOSED if there are 100+ graded picks (user, Dec 23; was 40+) and the 90% interval of mean clv_pts is above 0. Otherwise it stays paper.
#   Secondary, descriptive only: picks made when a rotation player was flagged as missing.
import datetime as dt, json, re, sys, time, urllib.parse, urllib.request
import xml.etree.ElementTree as ET
from concurrent.futures import ThreadPoolExecutor
from zoneinfo import ZoneInfo
import numpy as np
NY=ZoneInfo('America/New_York'); FILE='meac_ledger.json'; SEASON0='20261101'; LOOK=4
MEAC={'47':'Howard','2154':'Coppin State','2415':'Morgan State','2379':'Maryland Eastern Shore','2169':'Delaware State','2450':'Norfolk State','2428':'NC Central','2569':'South Carolina State'}
PIN={'47':'Howard','2154':'Coppin State','2415':'Morgan State','2379':'MD Eastern Shore','2169':'Delaware State','2450':'Norfolk State','2428':'North Carolina Central','2569':'South Carolina State'}
SB='https://site.api.espn.com/apis/site/v2/sports/basketball/mens-college-basketball'
CORE='https://sports.core.api.espn.com/v2/sports/basketball/leagues/mens-college-basketball'
now=dt.datetime.now(dt.timezone.utc); iso=lambda t:t.strftime('%Y-%m-%dT%H:%M:%SZ')
def raw(u,tries=3):
    for i in range(tries):
        try: return urllib.request.urlopen(urllib.request.Request(u,headers={'User-Agent':'Mozilla/5.0 (research; personal model)'}),timeout=25).read()
        except Exception as e: err=e; time.sleep(1+i)
    print('fetch failed',u[:110],str(err)[:80]); return None
def J(u):
    b=raw(u)
    try: return json.loads(b) if b else None
    except ValueError: return None
def num(x):
    if x is None: return None
    s=str(x).replace('+','').upper()
    if s in('EVEN','EV'): return 100.
    if s in('PK','PICK'): return 0.
    try: return float(s)
    except ValueError: return None
def when(s): return dt.datetime.fromisoformat(s.replace('Z','+00:00'))

# ---- ratings (pure function, tested against research/ownline/ratings.py) ----
def fit(games,prior,day,half=90.,lam=.1,carry=.95,lam0=20.,lam_hl=14.):
    """games: [day,hid,aid,neutral,hs,as]; returns predict(hid,aid,neutral)->(home margin,total) and per-team average vs D1."""
    ids=sorted({g[1] for g in games}|{g[2] for g in games}|set(prior['teams'])|set(MEAC)); ix={t:i for i,t in enumerate(ids)}; T=len(ids); P=2*T+2
    p0=np.zeros(P); p0[2*T]=prior['mu']; p0[2*T+1]=prior['hca']
    for t,(o,d) in prior['teams'].items(): p0[ix[t]]=o*carry; p0[T+ix[t]]=d*carry
    D=lambda s:dt.datetime.strptime(s,'%Y%m%d'); d0=min(g[0] for g in games); last=max(g[0] for g in games)
    A=np.zeros((P,P)); b=np.zeros(P)
    for g in games:
        w=.5**((D(last)-D(g[0])).days/half); h,a=ix[g[1]],ix[g[2]]; n=0. if g[3] else .5
        for o,d,s,y in((h,a,1,g[4]),(a,h,-1,g[5])):
            c=[o,T+d,2*T,2*T+1]; v=np.array([1,1,1,s*n]); A[np.ix_(c,c)]+=w*np.outer(v,v); b[c]+=w*v*y
    lt=lam+lam0*.5**((D(last)-D(d0)).days/lam_hl); r=np.full(P,lt); r[2*T]=.01**2; r[2*T+1]=.3**2
    th=np.linalg.solve(A+np.diag(r),b+r*p0)
    def pred(h,a,neutral):
        h,a=ix.get(h),ix.get(a)
        if h is None or a is None: return None
        n=0. if neutral else th[2*T+1]/2; ph=th[2*T]+n+th[h]+th[T+a]; pa=th[2*T]-n+th[a]+th[T+h]; return ph-pa,ph+pa
    cnt={}
    for g in games:
        for t in(g[1],g[2]): cnt[t]=cnt.get(t,0)+1
    d1=[ix[t] for t,c in cnt.items() if c>=5]
    rate={t:float(np.mean([th[ix[t]]+th[T+j]-th[j]-th[T+ix[t]] for j in d1 if j!=ix[t]])) for t in MEAC} if d1 else {}
    return pred,rate,cnt
dec=lambda o:1+(o/100 if o>0 else 100/-o)
def grade(p,g):
    m,t=g['hs']-g['as'],g['hs']+g['as']
    x=(m+p['home_line'] if p['side']=='home' else -m-p['home_line']) if p['mk']=='spread' else (t-p['line'] if p['side']=='Over' else p['line']-t)
    p['status']='WIN' if x>0 else 'LOSS' if x<0 else 'PUSH'; p['pnl']=round(dec(p['price'])-1,3) if x>0 else -1. if x<0 else 0.
    c=g.get('close') or {}
    if p['mk']=='spread' and c.get('spread') is not None: p['close']=c['spread']; p['clv_pts']=(p['home_line']-c['spread'])*(1 if p['side']=='home' else -1)
    if p['mk']=='total' and c.get('total') is not None: p['close']=c['total']; p['clv_pts']=(c['total']-p['line'])*(1 if p['side']=='Over' else -1)
def choose(g):
    """Paper picks for one league game at the first DraftKings line."""
    o,l=g.get('own'),g.get('first'); out=[]
    if not(g['league'] and o and l): return out
    if l.get('spread') is not None:
        e=o['margin']+l['spread']; side='home' if e>0 else 'away'; pr=l.get('hp' if side=='home' else 'ap')
        if abs(e)>=2: out.append(dict(mk='spread',side=side,home_line=l['spread'],line=l['spread'] if side=='home' else -l['spread'],price=pr or -110,gap=round(abs(e),1),team=g[side]))
    if l.get('total') is not None:
        e=o['total']-l['total']; side='Over' if e>0 else 'Under'
        if abs(e)>=3: out.append(dict(mk='total',side=side,line=l['total'],price=l.get('op' if e>0 else 'up') or -110,gap=round(abs(e),1),team=None))
    return out
# ---- odds ----
def dk(eid):
    j=J(f'{CORE}/events/{eid}/competitions/{eid}/odds?limit=50'); it=[x for x in (j or {}).get('items',[]) if 'draftkings' in str((x.get('provider') or {}).get('name','')).lower().replace(' ','') and 'live' not in str((x.get('provider') or {}).get('name','')).lower()]
    if not it: return None
    x=it[0]; h,a=x.get('homeTeamOdds') or {},x.get('awayTeamOdds') or {}; o={}
    def g(k):
        hk,ak,t=h.get(k) or {},a.get(k) or {},x.get(k) or {}; f=lambda z:num(z.get('american') if z.get('american') is not None else z.get('alternateDisplayValue'))
        return dict(spread=f(hk.get('pointSpread') or {}),hp=f(hk.get('spread') or {}),ap=f(ak.get('spread') or {}),total=f(t.get('total') or {}),op=f(t.get('over') or {}),up=f(t.get('under') or {}))
    cur=g('close')
    if cur['spread'] is None: cur=g('current')
    if cur['spread'] is None and x.get('spread') is not None: cur['spread']=num(x['spread']); cur['hp']=num(h.get('spreadOdds')); cur['ap']=num(a.get('spreadOdds'))
    if cur['total'] is None and x.get('overUnder') is not None: cur['total']=num(x['overUnder']); cur['op']=num(x.get('overOdds')); cur['up']=num(x.get('underOdds'))
    return dict(open=g('open'),cur=cur)
def pinnacle(day):
    j=J(f'https://raw.githubusercontent.com/Random228967/Cbb-/odds-data/pinnacle/{day[:4]}/{day[4:6]}/{day[6:]}.json'); return [g for g in (j or {}).get('games',{}).values() if g.get('lg')=='NCAAB']
# ---- lineups: who played, from box scores ----
def lineup(tid,evs):
    mins={}; seq=[]
    for e in evs[-6:]:
        s=J(f"{SB}/summary?event={e['id']}"); got={}
        for t in ((s or {}).get('boxscore') or {}).get('players') or []:
            if str((t.get('team') or {}).get('id'))!=tid: continue
            for st in t.get('statistics') or []:
                L=[str(x).upper() for x in (st.get('labels') or st.get('names') or [])]; k=L.index('MIN') if 'MIN' in L else 0
                for a in st.get('athletes') or []:
                    v=a.get('stats') or []; m=num(v[k]) if len(v)>k else None
                    got[(a.get('athlete') or {}).get('displayName')]=(m or 0.,bool(a.get('starter')))
        if got and sum(m for m,_ in got.values())>0: seq.append((e,got))
    if len(seq)<3: return dict(games=len(seq),missing=[],top=[])
    names={n for _,g in seq for n in g if n}; miss=[]; top=[]
    for n in names:
        pl=[g[n][0] for _,g in seq if n in g and g[n][0]>0]; avg=sum(pl)/len(pl) if pl else 0
        out=0
        for _,g in reversed(seq):
            if n in g and g[n][0]>0: break
            out+=1
        if avg>=20 and len(pl)>=2 and out: miss.append(dict(name=n,mpg=round(avg,1),missed=out))
        elif avg>=20 and len(pl)>=2: top.append(dict(name=n,mpg=round(avg,1)))
    return dict(games=len(seq),last=seq[-1][0]['date'],missing=sorted(miss,key=lambda x:-x['mpg']),top=sorted(top,key=lambda x:-x['mpg'])[:7])
WORDS=re.compile(r'\b(injur\w*|out for|sidelined|suspend\w*|suspension|dismiss\w*|ruled out|surgery|ineligible|eligib\w*|fired|interim|illness|torn|acl|knee|ankle)\b',re.I); NOT=re.compile(r"\b(women|women's|wbb|football|baseball|softball|volleyball|soccer|lacrosse|wrestling|nfl)\b",re.I)
SCHOOL={'47':'Howard Bison','2154':'Coppin State','2415':'Morgan State','2379':'Maryland Eastern Shore','2169':'Delaware State','2450':'Norfolk State','2428':'North Carolina Central','2569':'South Carolina State'}
def news(tid):
    b=raw('https://news.google.com/rss/search?hl=en-US&gl=US&ceid=US:en&q='+urllib.parse.quote(f'"{SCHOOL[tid]}" men\'s basketball when:7d'),2); out=[]
    try: items=ET.fromstring(b).iter('item') if b else []
    except ET.ParseError: items=[]
    key=SCHOOL[tid].split(' Bison')[0].lower()
    for i in items:
        t=i.findtext('title') or ''; u=i.findtext('link') or ''
        if re.search(r'\b(over|against|vs\.?|versus|beats?|rout(s|ed)?( of)?|blows? out|crush(es|ed)?|hosts?|to face|faces?|downs?|past|tops?|win (over|vs))\s+(the\s+)?'+re.escape(key),t,re.I): continue   # a story about the opponent
        if key in t.lower() and WORDS.search(t) and not NOT.search(t) and u.startswith('https://'): out.append(dict(title=t[:160],url=u,at=(i.findtext('pubDate') or '')[:16]))
    return out[:3]

def main():
    try: L=json.load(open(FILE))
    except FileNotFoundError: L=dict(schema='meac_v1',games={},picks=[])
    L['note']='PAPER TEST: MEAC specialist. Our own line vs DraftKings and Pinnacle. Never bets, never alerts.'
    today=now.astimezone(NY).date(); start=dt.datetime.strptime(SEASON0,'%Y%m%d').date()
    days=[(start+dt.timedelta(d)).strftime('%Y%m%d') for d in range((today-start).days+LOOK+1)]
    with ThreadPoolExecutor(8) as ex: boards=list(ex.map(lambda d:J(f'{SB}/scoreboard?dates={d}&groups=50&limit=500'),days))
    bad=[d for d,b in zip(days,boards) if b is None]
    if len(bad)>2: print('::error::ESPN scoreboard failed for',len(bad),'days; nothing changed'); sys.exit(1)
    done,evs,seen=[],[],set()
    for d,b in zip(days,boards):
        for e in (b or {}).get('events') or []:
            if e['id'] in seen: continue
            seen.add(e['id']); c=e['competitions'][0]; s={x['homeAway']:x for x in c['competitors']}
            if len(s)<2 or (e.get('season') or {}).get('type') not in(2,3): continue
            h,a=s['home'],s['away']; hid,aid=str(h['team']['id']),str(a['team']['id']); st=e['status']['type']; fin=bool(st.get('completed')) and st.get('name')=='STATUS_FINAL'
            r=dict(id=e['id'],date=e['date'],hid=hid,aid=aid,home=h['team'].get('shortDisplayName') and h['team']['location'],away=a['team'].get('location'),neutral=bool(c.get('neutralSite')),fin=fin,state=st.get('state'),name=st.get('name'),league=hid in MEAC and aid in MEAC and bool(c.get('conferenceCompetition')))
            if fin: r['hs'],r['as']=int(h['score']),int(a['score'])
            if fin and r['hs']>0 and r['as']>0: done.append([when(e['date']).astimezone(NY).strftime('%Y%m%d'),hid,aid,r['neutral'],r['hs'],r['as']])
            if hid in MEAC or aid in MEAC: evs.append(r)
    if len(done)<500: print('::error::only',len(done),'finished games found; nothing changed'); sys.exit(1)
    # like the research version: predictions use games from EARLIER days only
    tday=today.strftime('%Y%m%d'); pred,rate,cnt=fit([g for g in done if g[0]<tday],json.load(open('auto/meac_prior.json')),tday)
    evs.sort(key=lambda r:r['date']); up=[r for r in evs if r['state']=='pre' and when(r['date'])>now and r['name']=='STATUS_SCHEDULED']
    with ThreadPoolExecutor(4) as ex: L['lineups']=dict(zip(MEAC,ex.map(lambda t:lineup(t,[e for e in evs if e['fin'] and t in(e['hid'],e['aid'])]),MEAC))); nw=dict(zip(MEAC,ex.map(news,MEAC)))
    L['news']=nw; L['ratings']=[dict(id=t,team=MEAC[t],rating=round(rate.get(t,0),1),games=cnt.get(t,0)) for t in sorted(MEAC,key=lambda t:-rate.get(t,-99))]
    pins={d:pinnacle(d) for d in sorted({when(r['date']).astimezone(NY).strftime('%Y%m%d') for r in up})}
    for r in up:
        g=L['games'].setdefault(r['id'],{}); g.update({k:r[k] for k in('id','date','hid','aid','home','away','neutral','league')}); g['status']='pre'
        p=pred(r['hid'],r['aid'],r['neutral']); g['own']=dict(margin=round(p[0],1),total=round(p[1],1)) if p else None; g['own_at']=iso(now)
        o=dk(r['id'])
        if o and (o['cur']['spread'] is not None or o['cur']['total'] is not None):
            g['open']=o['open']; g['now']={**o['cur'],'at':iso(now)}
            if not g.get('first'): g['first']={**o['cur'],'at':iso(now)}; g['own_first']=g['own']
            elif g['first'].get('spread') is None and o['cur']['spread'] is not None: g['first'].update(spread=o['cur']['spread'],hp=o['cur']['hp'],ap=o['cur']['ap'],spread_at=iso(now))
            elif g['first'].get('total') is None and o['cur']['total'] is not None: g['first'].update(total=o['cur']['total'],op=o['cur']['op'],up=o['cur']['up'],total_at=iso(now))
        for x in pins[when(r['date']).astimezone(NY).strftime('%Y%m%d')]:
            t=r['hid'] if r['hid'] in PIN else r['aid']; nm=x['home'] if r['hid']==t else x['away']
            if nm==PIN[t] and abs((when(x['start'])-when(r['date'])).total_seconds())<5400:
                q=x.get('close') or x.get('open') or {}; g['pin']=dict(spread=(q.get('s') or [None])[0],total=(q.get('t') or [None])[0],at=q.get('at'))
        flags=[f"{MEAC[t]}: {m['name']} ({m['mpg']:.0f} min a game) missed the last {'game' if m['missed']==1 else str(m['missed'])+' games'}" for t in(r['aid'],r['hid']) if t in MEAC for m in L['lineups'][t]['missing']]
        g['flags']=flags; have={(p['game_id'],p['mk']) for p in L['picks']}
        for p in choose(g):
            if (r['id'],p['mk']) in have: continue
            L['picks'].append(dict(p,pick_id=f"meac_{r['id']}_{p['mk']}",game_id=r['id'],game=f"{r['away']} @ {r['home']}",commence_time=r['date'],book='draftkings',own=g['own'],flags=flags,logged_at=iso(now),status='OPEN',pnl=0))
    byid={r['id']:r for r in evs}
    for i,g in L['games'].items():
        r=byid.get(i)
        if not r: continue
        if g.get('status')!='final' and r['fin']:
            o=dk(i); g.update(status='final',hs=r['hs'],**{'as':r['as']}); g['close']={k:o['cur'][k] for k in('spread','total')} if o else None
        elif r['name'] in('STATUS_POSTPONED','STATUS_CANCELED'): g['status']='off'
        elif r['state']=='in': g['status']='live'
        for p in L['picks']:
            if p['game_id']==i and p['status']=='OPEN':
                if g['status']=='final': grade(p,g)
                elif g['status']=='off': p['status']='VOID'
    G=[p for p in L['picks'] if p['status'] in('WIN','LOSS','PUSH')]; c=[p['clv_pts'] for p in G if p.get('clv_pts') is not None]; s=dict(w=sum(p['status']=='WIN' for p in G),l=sum(p['status']=='LOSS' for p in G),units=round(sum(p['pnl'] for p in G),2),n_clv=len(c))
    if c: m=float(np.mean(c)); s['clv']=round(m,2); s['clv_lo']=round(m-1.645*float(np.std(c,ddof=1))/len(c)**.5,2) if len(c)>1 else None
    s['propose']=bool(len(c)>=100 and (s.get('clv_lo') or 0)>0); L['record']=s; L['updated_at']=iso(now); L['through']=max(g[0] for g in done if g[0]<tday); L['n_games']=len(done)
    old=iso(now-dt.timedelta(days=10)); keep={p['game_id'] for p in L['picks']}; L['games']={i:g for i,g in L['games'].items() if g['date']>old or i in keep}
    json.dump(L,open(FILE,'w'),indent=1); print(f"MEAC: {len(done)} finished games, {len(up)} upcoming, {sum(1 for r in up if L['games'][r['id']].get('now'))} with a DraftKings line, {sum(1 for r in up if L['games'][r['id']].get('pin'))} with Pinnacle, {len(L['picks'])} paper picks, record {s}")
    for r in up: g=L['games'][r['id']]; print(' ',r['date'],r['away'],'@',r['home'],'LEAGUE' if r['league'] else '','own',g['own'],'dk',{k:(g.get('now') or {}).get(k) for k in('spread','total')},'pin',g.get('pin'),g['flags'])
    for e in [e for e in evs if e['fin']][-3:]: print('  line check (finished)',e['date'],e['away'],'@',e['home'],dk(e['id']))
    print('ratings',[(x['team'],x['rating'],x['games']) for x in L['ratings']]); print('news',{MEAC[t]:[n['title'] for n in v] for t,v in nw.items() if v})
if __name__=='__main__': main()
