# SMALL-CONFERENCE TOTALS, MEAC INCLUDED (user yes, Dec 23 2026). PAPER TEST ONLY: never bets, never alerts. Free data only (ESPN), 0 Odds API credits.
# Number: team ratings from final scores (weight 1) + DraftKings closing lines of earlier games (weight 5), half-life 30 days, 90% of last season kept.
#   Settings frozen from Jan 2024 + Jan 2025, checked once on 2025-26 (claude/lessons_learned.md, Dec 23). Injuries are only in it through past lines.
# PRE-REGISTERED (before any result): one paper pick per conference game in a small conference, at the FIRST DraftKings total this script sees, if our total is
#   3+ points off and both teams have 5+ games. Small conference = average closing line in non-conference games below the median conference; frozen on the first run.
#   Judge = points gained by DraftKings' close. Also kept: minutes the first number lasted, record, and log loss of our chance vs the market's.
#   READ at 100 graded picks. Real money (MEAC totals, $15) is only PROPOSED if points gained average 1.0+ with the 90% range above 0, the record is
#   profitable, and our log loss beats the market's. Past data: prices from 9 AM on gained 0.84 and only broke even, so "above 0" alone is not enough.
# SPREADS (user yes, Dec 31 2026): same number, gap and 5+ games, at the first DraftKings spread seen. Paper only, own list (spread_picks) and record. Rule and failed past test: research/SMALLCONF_SPREADS_RULE.md
# Modes: full = refit, predict, grade. watch = look for new lines only (saves only when something changed).
import json,math,os,sys,datetime as dt
from concurrent.futures import ThreadPoolExecutor
import numpy as np
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from meac import J,SB,NY,MEAC,now,iso,when,dk,dec,grade
FILE='smallconf_ledger.json'; LINES='smallconf_lines.json'; PRIOR='auto/smallconf_prior.json'
S0='20261101'; FETCH_FROM='20261201'; WL,HALF,LAM,LAM0,LAM_HL=5.,30.,.1,20.,14.; GAP,MIN_G=3.,5; BETA,SD=.38,16.9   # share of our gap that showed up in past results at the opener (3 seasons)
BETA_S,SD_S=.176,10.92   # spreads: share of our gap that showed up, measured on 2023-24 and 2024-25
D=lambda s:dt.datetime.strptime(s,'%Y%m%d'); Phi=lambda z:.5*(1+math.erf(z/2**.5)); imp=lambda o:1/dec(o)
def fit(games,prior):
    """games: [day,hid,aid,neutral,hs,as,close_spread|None,close_total|None] -> predict(hid,aid,neutral)->(margin,total), games per team"""
    P=prior['teams']; ids=sorted({g[1] for g in games}|{g[2] for g in games}); ix={t:i for i,t in enumerate(ids)}; T=len(ids)
    pr=np.array([P.get(t,[0,0])[0] for t in ids]+[prior['hca']]); pq=np.array([P.get(t,[0,0])[1] for t in ids]+[prior['mu2']])
    A=np.zeros((T+1,T+1)); B=A.copy(); a=np.zeros(T+1); b=a.copy(); last=max(D(g[0]) for g in games); d0=min(D(g[0]) for g in games); cnt={}
    for d,h,v,n,hs,as_,cs,ct in games:
        w=.5**((last-D(d)).days/HALF); c=[ix[h],ix[v],T]; m=np.array([1.,-1.,0. if n else 1.]); t=np.ones(3)
        for y,k in((hs-as_,1.),(None if cs is None else -cs,WL)):
            if y is not None: A[np.ix_(c,c)]+=w*k*np.outer(m,m); a[c]+=w*k*m*y
        for y,k in((hs+as_,1.),(ct,WL)):
            if y is not None: B[np.ix_(c,c)]+=w*k*np.outer(t,t); b[c]+=w*k*t*y
        for x in(h,v): cnt[x]=cnt.get(x,0)+1
    r=np.full(T+1,LAM+LAM0*.5**((last-d0).days/LAM_HL)); r[T]=.05
    x=np.linalg.solve(A+np.diag(r),a+r*pr); y=np.linalg.solve(B+np.diag(r),b+r*pq)
    m=lambda t:x[ix[t]] if t in ix else P.get(t,[0,0])[0]; q=lambda t:y[ix[t]] if t in ix else P.get(t,[0,0])[1]
    return (lambda h,v,n:(float((0 if n else x[T])+m(h)-m(v)),float(y[T]+q(h)+q(v)))),cnt
def parse(boards):
    out={}
    for b in boards:
        for e in (b or {}).get('events') or []:
            c=e['competitions'][0]; s={x['homeAway']:x for x in c['competitors']}
            if e['id'] in out or len(s)<2 or (e.get('season') or {}).get('type') not in(2,3): continue
            h,a=s['home'],s['away']; st=e['status']['type']; fin=bool(st.get('completed')) and st.get('name')=='STATUS_FINAL'
            r=dict(id=e['id'],date=e['date'],hid=str(h['team']['id']),aid=str(a['team']['id']),home=h['team'].get('location'),away=a['team'].get('location'),hc=str(h['team'].get('conferenceId') or ''),ac=str(a['team'].get('conferenceId') or ''),neutral=bool(c.get('neutralSite')),conf=bool(c.get('conferenceCompetition')),fin=fin,state=st.get('state'),name=st.get('name'))
            if fin: r['hs'],r['as']=int(h['score']),int(a['score'])
            out[e['id']]=r
    return out
def small(ev,lines):
    s={}; cf={}
    for r in ev.values():
        for t,c in((r['hid'],r['hc']),(r['aid'],r['ac'])):
            if c: cf[t]=c
        l=lines.get(r['id'])
        if r['fin'] and not r['conf'] and l and l[0] is not None: s.setdefault(r['hid'],[]).append(-l[0]); s.setdefault(r['aid'],[]).append(l[0])
    C={}
    for t,v in s.items():
        if t in cf: C.setdefault(cf[t],[]).append(float(np.mean(v)))
    M={c:float(np.mean(v)) for c,v in C.items() if len(v)>=5}; med=float(np.median(list(M.values())))
    return sorted(c for c,m in M.items() if m<med),{c:round(m,1) for c,m in M.items()}
def is_open(o): return bool(o and o['cur'].get('total') is not None)
def look_spread(L,r,g,o):
    """first DraftKings spread of a game -> at most one paper pick; games whose spread was already up when this test began are skipped"""
    c=(o or {}).get('cur') or {}; x=c.get('spread')
    if x is None: return False
    h=g.get('shist')
    if h is None:
        if g.get('now'): g['shist']=[[iso(now),x,c.get('hp'),c.get('ap')]]; g['sfirst']='missed'; return True
        h=g['shist']=[]
    if h and h[-1][1:]==[x,c.get('hp'),c.get('ap')]: return False
    h.append([iso(now),x,c.get('hp'),c.get('ap')])
    if g.get('sfirst') is None:
        g['sfirst']=h[0]; e=g['own']['margin']+x
        if g['pool'] and abs(e)>=GAP:
            side='home' if e>0 else 'away'; a,b=c.get('hp') or -110,c.get('ap') or -110; pm=imp(a)/(imp(a)+imp(b)); pm=pm if side=='home' else 1-pm
            L.setdefault('spread_picks',[]).append(dict(pick_id=f"sc_{r['id']}_spread",game_id=r['id'],game=f"{r['away']} @ {r['home']}",meac=g['meac'],commence_time=r['date'],book='draftkings',mk='spread',side=side,team=r[side],home_line=x,line=x if side=='home' else -x,price=a if side=='home' else b,own=g['own']['margin'],gap=round(abs(e),1),p_model=round(Phi(BETA_S*abs(e)/SD_S),4),p_market=round(pm,4),logged_at=iso(now),status='OPEN',pnl=0))
    return True
def records(L):
    S=L.get('spread_picks',[]); return dict(all=rec(L['picks']),meac=rec([p for p in L['picks'] if p['meac']]),spreads=rec(S),spreads_meac=rec([p for p in S if p['meac']]))
def look(L,ev):
    """new or changed DraftKings totals for upcoming games we have a number for; returns True if anything changed"""
    up=[r for r in ev.values() if r['id'] in L['games'] and r['state']=='pre' and r['name']=='STATUS_SCHEDULED' and when(r['date'])>now]; ch=False
    with ThreadPoolExecutor(6) as ex: od=dict(zip([r['id'] for r in up],ex.map(lambda r:dk(r['id']),up)))
    for r in up:
        g,o=L['games'][r['id']],od[r['id']]; ch=look_spread(L,r,g,o) or ch
        if not is_open(o):
            if not g.get('hist') and o is not None: g['none_at']=iso(now)
            continue
        c=o['cur']; h=g.setdefault('hist',[]); g['now']=dict(spread=c['spread'],total=c['total'],at=iso(now))
        if not h or h[-1][1:]!=[c['total'],c['op'],c['up']]: h.append([iso(now),c['total'],c['op'],c['up']]); ch=True
        if len(h)==1 and not g.get('first'):
            g['first']=h[0]; e=g['own']['total']-c['total']; side='Over' if e>0 else 'Under'
            if g['pool'] and abs(e)>=GAP:
                a,b=c['op'] or -110,c['up'] or -110; pm=imp(a)/(imp(a)+imp(b)); pm=pm if side=='Over' else 1-pm
                L['picks'].append(dict(pick_id=f"sc_{r['id']}_total",game_id=r['id'],game=f"{r['away']} @ {r['home']}",meac=g['meac'],commence_time=r['date'],book='draftkings',mk='total',side=side,line=c['total'],price=a if side=='Over' else b,own=g['own']['total'],gap=round(abs(e),1),p_model=round(Phi(BETA*abs(e)/SD),4),p_market=round(pm,4),none_at=g.get('none_at'),logged_at=iso(now),status='OPEN',pnl=0))
    return ch
def held(p,g):   # minutes until the total first got worse for the pick (to tip if never)
    s=1 if p['side']=='Over' else -1; t0=when(p['logged_at'])
    t=next((when(x[0]) for x in g.get('hist',[]) if (x[1]-p['line'])*s>0),None); return round(((t or when(p['commence_time']))-t0).total_seconds()/60),t is not None
def rec(P):
    F=[p for p in P if p['status'] in('WIN','LOSS','PUSH')]; c=[p['clv_pts'] for p in F if p.get('clv_pts') is not None]; Z=[p for p in F if p['status']!='PUSH']
    s=dict(n=len(F),w=sum(p['status']=='WIN' for p in F),l=sum(p['status']=='LOSS' for p in F),units=round(sum(p['pnl'] for p in F),2),n_clv=len(c),open=sum(p['status']=='OPEN' for p in P))
    if c: m=float(np.mean(c)); e=1.645*float(np.std(c,ddof=1))/len(c)**.5 if len(c)>1 else None; s.update(clv=round(m,2),clv_lo=None if e is None else round(m-e,2),clv_hi=None if e is None else round(m+e,2))
    if Z:
        ll=lambda k:round(float(np.mean([-math.log(p[k] if p['status']=='WIN' else 1-p[k]) for p in Z])),4); s.update(ll_model=ll('p_model'),ll_market=ll('p_market'))
    h=[p['held_min'] for p in F if p.get('held_min') is not None]
    if h: s['held_med']=round(float(np.median(h)))
    s['propose']=bool(s['n_clv']>=100 and s.get('clv',0)>=1 and (s.get('clv_lo') or 0)>0 and s['units']>0 and s.get('ll_model',9)<s.get('ll_market',0)); return s
def main(mode):
    try: L=json.load(open(FILE))
    except FileNotFoundError: L=dict(schema='smallconf_v1',games={},picks=[])
    day=lambda d:(now.astimezone(NY).date()+dt.timedelta(d)).strftime('%Y%m%d'); board=lambda d:J(f'{SB}/scoreboard?dates={d}&groups=50&limit=500'); today=day(0)
    if mode=='watch':
        if not L['games']: print('no games yet'); return
        ev=parse([board(day(i)) for i in range(4)])
        if look(L,ev): L['updated_at']=iso(now); L['record']=records(L); json.dump(L,open(FILE,'w'),indent=1)
        print('watch',len(ev),'games on the board,',sum(1 for g in L['games'].values() if g.get('hist')),'with a line,',len(L['picks']),'paper totals,',len(L.get('spread_picks',[])),'paper spreads'); return
    n=(D(today)-D(S0)).days; days=[(D(S0)+dt.timedelta(i)).strftime('%Y%m%d') for i in range(n+4)]
    with ThreadPoolExecutor(8) as ex: B=list(ex.map(board,days))
    if sum(b is None for b in B)>2: print('::error::ESPN scoreboard failed; nothing changed'); sys.exit(1)
    ev=parse(B); lines=json.load(open(LINES)); ld=lambda r:when(r['date']).astimezone(NY).strftime('%Y%m%d')
    done=[r for r in ev.values() if r['fin'] and r['hs']>0 and r['as']>0]
    if len(done)<500: print('::error::only',len(done),'finished games; nothing changed'); sys.exit(1)
    need=[r for r in done if r['id'] not in lines and ld(r)>=FETCH_FROM]
    with ThreadPoolExecutor(8) as ex: got=list(ex.map(lambda r:dk(r['id']),need))
    for r,o in zip(need,got):
        if is_open(o) or (o and o['cur'].get('spread') is not None): lines[r['id']]=[o['cur']['spread'],o['cur']['total']]
        elif (now-when(r['date'])).days>=2: lines[r['id']]=[None,None]
    json.dump(lines,open(LINES,'w'),separators=(',',':'))
    G=[[ld(r),r['hid'],r['aid'],r['neutral'],r['hs'],r['as'],*(lines.get(r['id']) or [None,None])] for r in done if ld(r)<today]
    pred,cnt=fit(G,json.load(open(PRIOR)))
    if 'small_conf' not in L: L['small_conf'],L['conf_strength']=small(ev,lines); L['frozen_at']=iso(now)
    for r in ev.values():
        if r['state']!='pre' or r['name']!='STATUS_SCHEDULED' or when(r['date'])<=now: continue
        meac=r['hid'] in MEAC or r['aid'] in MEAC; pool=r['conf'] and r['hc']==r['ac'] and r['hc'] in L['small_conf'] and min(cnt.get(r['hid'],0),cnt.get(r['aid'],0))>=MIN_G
        if not(meac or pool): continue
        m,t=pred(r['hid'],r['aid'],r['neutral']); g=L['games'].setdefault(r['id'],{}); g.update({k:r[k] for k in('id','date','home','away','neutral')},pool=pool,meac=r['hid'] in MEAC and r['aid'] in MEAC,own=dict(margin=round(m,1),total=round(t,1)),own_at=iso(now),status='pre')
    look(L,ev)
    for p in L['picks']+L.get('spread_picks',[]):
        r=ev.get(p['game_id']); g=L['games'].get(p['game_id'])
        if p['status']!='OPEN' or not r or not g: continue
        if r['fin']:
            o=dk(r['id']); l=lines.get(r['id']) or ([o['cur']['spread'],o['cur']['total']] if o else [None,None])
            g.update(status='final',hs=r['hs'],close=dict(spread=l[0],total=l[1]),**{'as':r['as']}); grade(p,g)
            if p['mk']=='total': p['held_min'],p['got_worse']=held(p,g)
        elif r['name'] in('STATUS_POSTPONED','STATUS_CANCELED'): p['status']='VOID'
    L['record']=records(L); L['updated_at']=iso(now); L['n_games']=len(G); L['n_lined']=sum(1 for g in G if g[7] is not None)
    keep={p['game_id'] for p in L['picks']+L.get('spread_picks',[])}; old=iso(now-dt.timedelta(days=3)); L['games']={i:g for i,g in L['games'].items() if g['date']>old or i in keep}
    json.dump(L,open(FILE,'w'),indent=1)
    print(f"{len(G)} games used, {L['n_lined']} with closing lines, {len(need)} looked up; small conferences {len(L['small_conf'])}; {len(L['games'])} games kept; {len(L['picks'])} paper picks; record {L['record']}")
    hc={r['hc'] for r in ev.values() if r['hid'] in MEAC}; print('MEAC conference id',hc,'in pool',hc<=set(L['small_conf'])|{''},'strength',L.get('conf_strength'))
    for g in sorted(L['games'].values(),key=lambda g:g['date'])[:40]: print(' ',g['date'],g['away'],'@',g['home'],'pool' if g['pool'] else '-',g['own'],g.get('now'))
if __name__=='__main__': main('watch' if 'watch' in sys.argv[1:] else 'full')
