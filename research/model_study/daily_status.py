"""Daily grading status for all ledgers: record, ROI with 90% CI, CLV vs Pinnacle close. Run from repo root."""
import json, math, collections, datetime as dt
def load(f): return json.load(open(f+'.json'))
def summ(P, label):
    g=[p for p in P if p.get('status') in ('WIN','LOSS','PUSH')]
    w=sum(p['status']=='WIN' for p in g); l=sum(p['status']=='LOSS' for p in g)
    st=[p.get('stake_u') or 1 for p in g]; pnl=[(p.get('pnl') or 0)*(p.get('stake_u') or 1) for p in g]  # ledger pnl is per 1u staked
    roi=sum(pnl)/sum(st) if g else 0
    r=[pn/s for pn,s in zip(pnl,st)]
    sd=(sum((x-roi)**2 for x in r)/max(1,len(r)-1))**.5 if len(r)>1 else 0
    se=sd/math.sqrt(len(r)) if r else 0
    clv=[p['pin_clv_ev'] for p in P if isinstance(p.get('pin_clv_ev'),(int,float))]
    clvs=f"CLV {sum(clv)/len(clv)*100:+.1f}% (n={len(clv)}, {sum(c>0 for c in clv)/len(clv)*100:.0f}% pos)" if clv else "CLV n/a"
    op=[p for p in P if p.get('status')=='OPEN']
    print(f"{label:34s} {w}-{l}  pnl {sum(pnl):+.2f}u ROI {roi*100:+.1f}% ±{1.645*se*100:.0f} | {clvs} | open {len(op)}")
    return op
now=dt.datetime.now(dt.timezone.utc)
def stuck(op,label):
    for p in op:
        ct=p.get('commence_time')
        if ct:
            t=dt.datetime.fromisoformat(ct.replace('Z','+00:00'))
            if (now-t).total_seconds()>2*86400: print('  STUCK OPEN >2d:',label,p.get('pick_id'),ct)
ev=load('ev_ledger')['picks']; bc=load('bet_checks')['checks']
real=[p for p in ev if p.get('bet')]
def chk(p):
    k='ev|'+p['pick_id'].replace('ev_','',1); return bc.get(k,{})
placed=[p for p in real if chk(p).get('placed_at')]
missing=[p for p in real if chk(p).get('missing_at')]
# Dec 21: a bet ticked AFTER tip-off is not the pre-game pick the scanner sent (Delaware ML Dec 20: alert -142, really bet +154 in-game) -> not counted
def late(p):
    a,c=chk(p).get('placed_at'),p.get('commence_time')
    return bool(a and c and dt.datetime.fromisoformat(a.replace('Z','+00:00'))>dt.datetime.fromisoformat(c.replace('Z','+00:00')))
for p in real:
    if late(p): print('  excluded from real record (ticked after tip-off):',p['selection'],p['book'],p['price'],p['status'])
countable=[p for p in real if not chk(p).get('missing_at') and not late(p)]
stuck(summ(countable,'REAL bets (excl. missing)'),'ev')
summ([p for p in placed if not late(p)],'  ticked placed')
print('  real bets flagged missing:',len(missing))
summ([p for p in ev if not p.get('bet')],'ev shadow/non-bet')
summ([p for p in ev if p.get('agree_rule') or p.get('both_agree')],'ev AGREE-tagged')
for lg in sorted(set(p['league'] for p in ev)): summ([p for p in ev if p['league']==lg],'  ev '+lg)
for f in ['ev_pin_ledger','ev_pass_ledger','ev_testbooks_ledger','deriv_ledger','props_ledger','fp_ledger']:
    P=load(f)['picks']; stuck(summ(P,f),f)
fp=load('fp_ledger')['picks']
for sp in ['nba','nfl']:
    for ls in ['big','small','untagged']:
        summ([p for p in fp if (p.get('sport') or 'nba').lower()==sp and (p.get('line_size') or 'untagged')==ls],f'  fp {sp} {ls}')
lt=load('live_tests_ledger')['picks']
for t in sorted(set(p.get('test') for p in lt)): stuck(summ([p for p in lt if p.get('test')==t],'live '+str(t)),'live')
import os
if os.path.exists('soccer_ledger.json'):
    sl=load('soccer_ledger')['picks']; summ(sl,'soccer (EPL tripwire)'); summ([p for p in sl if p.get('agree')],'  soccer agree')
for t in ['nfl_wind']:
    W=[p for p in lt if p.get('test')==t]
    for p in W: print('  wind bet',p.get('game'),p.get('selection'),p.get('price'),p.get('status'),'forecast',p.get('wind'),'gust',p.get('gust'))
d=load('ev_ledger'); print('credits_left',d.get('credits_left'),'last_run',d.get('last_run'))
for f in ['deriv_ledger','props_ledger','fp_ledger']:
    x=load(f); print(f,'credits',x.get('credits'),x.get('credits_nfl',''))
# Availability sample (scanner field avail, added Dec 14 with the user's approval) and Pinnacle limit buckets
for f in ['ev_ledger','ev_pin_ledger']:
    P=load(f)['picks']; a=[p for p in P if 'avail' in p]
    if a: print(f'{f} availability sample: {sum(1 for p in a if p["avail"])}/{len(a)} really available; CLV on available ones:',
                [round(p['pin_clv_ev'],3) for p in a if p['avail'] and isinstance(p.get('pin_clv_ev'),(int,float))][:20])
    L=[p for p in P if isinstance(p.get('pin_limit') or (p.get('pin') or {}).get('limit'),(int,float))]
    if L: print(f'{f} picks with Pinnacle limit logged: {len(L)}')
# Alt-line paper test (Dec 14): bought alt rungs on AGREE picks. Kill rule: after 20 picks, median +1.5..+4.5 rung edge < 1% while main >= 2%.
if os.path.exists('alt_ledger.json'):
    A=load('alt_ledger'); R=A.get('rows',[])
    def rung_edge(r,lo,hi):
        v=[(x.get('pin_ev') if x.get('pin_ev') is not None else x.get('ev')) for x in r['ladder'] if lo<=x['bought']<=hi]
        v=[x for x in v if isinstance(x,(int,float))]; return sorted(v)[len(v)//2] if v else None
    me=[rung_edge(r,0,0.4) for r in R]; be=[rung_edge(r,1.5,4.5) for r in R]
    me=[x for x in me if x is not None]; be=[x for x in be if x is not None]
    med=lambda v: sorted(v)[len(v)//2] if v else None
    print(f"alt paper test: {len(R)} picks ({sum(r['status']=='GRADED' for r in R)} graded) | median main edge {med(me)} | median +1.5..+4.5 edge {med(be)} | credits {A.get('credits')}")
    # Dec 15: the kill rule counts only rows fetched promptly (lag_min <= 10) whose main rung still had >= 2% edge at fetch
    V=[r for r in R if isinstance(r.get('lag_min'),(int,float)) and r['lag_min']<=10 and (rung_edge(r,0,0.4) or -1)>=0.02]
    vb=[x for x in (rung_edge(r,1.5,4.5) for r in V) if x is not None]
    print(f"  kill-rule rows (lag <= 10 min, main edge >= 2%): {len(V)} of 20 needed | median +1.5..+4.5 edge {med(vb)}")
    for b in (0,2,4,6):
        g=[x for r in R if r['status']=='GRADED' for x in r['ladder'] if abs(x['bought']-b)<1.01 and x.get('res') in ('WIN','LOSS')]
        if g: print(f"   bought ~{b}: {sum(x['res']=='WIN' for x in g)}-{sum(x['res']=='LOSS' for x in g)} pnl {sum(x['pnl'] for x in g):+.2f}u")
# Dec 18: CLV that counts = on prices that were REALLY at the book. Recomputed vs Pinnacle's true close (odds-data archive, zero-band
# translation) -> research/model_study/clv_recheck.py. Most AGREE-tagged shadow picks are 'not offered' feed prices (mostly Fanatics).
try:
    import sys as _s, re as _re
    _s.argv = [_s.argv[0], '/tmp/od']; _s.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__))))
    import clv_recheck as _C
    if os.path.isdir('/tmp/od/pinnacle'):
        _ev = json.load(open('ev_ledger.json'))['picks']; _out = {}
        for p in _ev:
            if not p.get('agree_rule') or p.get('status') not in ('WIN', 'LOSS', 'PUSH', 'OPEN'): continue
            g, sw = _C.find(p); f = _C.fair_close(p, g, sw) if g else None
            if f is None: continue
            k = 'verified (alerted)' if p.get('alerted_at') else ('not offered / blocked' if p.get('bet_block') else 'other')
            _out.setdefault(k, []).append(f * _C.dec(_C.gprice(p)) - 1)
        for k, v in _out.items(): print(f"AGREE true-close CLV, {k:22s}: n={len(v):3d} mean {sum(v)/len(v):+.3f} beat close {sum(x > 0 for x in v)/len(v):.0%}")
        # 25-alert rule (user-approved Dec 18): verified DraftKings/FanDuel AGREE alerts, graded or open, with a true close
        _r = []; _rm = {}
        for p in _ev:
            if p.get('agree_rule') and p.get('alerted_at') and p.get('book') in ('draftkings', 'fanduel'):
                g, sw = _C.find(p); f = _C.fair_close(p, g, sw) if g else None
                if f is not None: _r.append(f * _C.dec(_C.gprice(p)) - 1); _rm.setdefault({'t': 'totals (LIVE)', 'm': 'moneylines (paper since Dec 22)', 's': 'spreads (paper since Dec 20)'}.get(p.get('mk'), str(p.get('mk'))), []).append(_r[-1])
        if _r:
            m = sum(_r) / len(_r)
            print(f"25-ALERT RULE (Dec 18; acted on Dec 21-22, totals re-opened by the user Dec 22): {len(_r)} verified DK/FD AGREE alerts, true-close CLV {m:+.3f}")
            for k, v in sorted(_rm.items()): _m = sum(v)/len(v); _h = 1.645*(sum((x-_m)**2 for x in v)/max(1,len(v)-1)/len(v))**.5; print(f"   {k}: n={len(v)} mean {_m:+.3f} (90% {_m-_h:+.3f} to {_m+_h:+.3f}, median {sorted(v)[len(v)//2]:+.3f}, worst {min(v):+.3f})")
except Exception as e:
    print('true-close CLV check skipped:', e)

# Line-gap bands (Dec 18 decision): research-only. Live guard stays at 2.0 pts until this shows a real difference.
try:
    _gb = {}
    for _p in ev:
        if _p.get('mk') not in ('s', 't') or _p.get('line_gap') is None or _p.get('pin_close_fair') is None or _p.get('price') is None: continue
        _g = float(_p['line_gap']); _k = '0-1' if _g <= 1 else ('1-1.5' if _g <= 1.5 else ('1.5-2' if _g < 2 else ('2' if _g == 2 else '>2')))
        _gb.setdefault(_k, []).append(_p['pin_close_fair'] * _C.dec(_C.gprice(_p)) - 1)
    for _k in ['0-1', '1-1.5', '1.5-2', '2', '>2']:
        _v = _gb.get(_k, [])
        if _v: print(f"LINE-GAP BAND {_k:>6}: n={len(_v):3d} CLV vs Pinnacle close {100*sum(_v)/len(_v):+.1f}% (need n>=30 per band before any rule change)")
except Exception as _e:
    print('line-gap band report skipped:', _e)

# Dec 21: PROP PRICE QUALITY = price taken vs (1) the no-vig US-book close and (2) Pinnacle's own prop close (tick collector, s='pinp', from Dec 21).
try:
    import math as _m, gzip as _gz, glob as _gl, unicodedata as _u
    _dec=lambda o: 1+o/100 if o>0 else 1+100/-o; _imp=lambda o: -o/(-o+100) if o<0 else 100/(o+100)
    _T=lambda s: dt.datetime.fromisoformat(s.replace('Z','+00:00')).timestamp()
    _K={'player_points':(2.2,'points'),'player_rebounds':(1.3,'rebounds'),'player_assists':(1.4,'assists'),'player_threes':(1.3,'three')}
    def _nm(x):
        x=''.join(c for c in _u.normalize('NFD',str(x)) if not _u.combining(c)).lower(); x=_re.sub(r'[^a-z ]','',x); return _re.sub(r'\s+',' ',_re.sub(r'\b(jr|sr|ii|iii|iv)\b','',x)).strip()
    def _adj(p,L): d=(L-p['line'])*(1 if p['side']=='Over' else -1); return .24*d/_m.sqrt(_K[p['mk']][0]*max(p['line'],.5)+(.15*p['line'])**2)   # books' own per-point slope ~0.6 x normal model
    def _show(lbl,v):
        if len(v)>1:
            m=sum(v)/len(v); sd=(sum((x-m)**2 for x in v)/(len(v)-1))**.5; print(f"PROP PRICE vs close, {lbl:34s} n={len(v):3d} {100*m:+.1f}% ±{164.5*sd/len(v)**.5:.1f}")
        else: print(f"PROP PRICE vs close, {lbl:34s} n={len(v)}")
    _q=[p for p in fp if p.get('mk') in _K]; _us=[]
    for p in _q:
        if p.get('close_p_market') is None or _T(p['commence_time'])-_T(p['close_at'])>5400: continue
        _us.append((p,(p['close_p_market']+_adj(p,p['close_line']))*_dec((p.get('mine') or p['best'])['price'])-1))
    _show('US no-vig, all',[c for _,c in _us]); _show('US no-vig, placed',[c for p,c in _us if p.get('user_placed')]); _show("US no-vig, 'big'",[c for p,c in _us if p.get('line_size')=='big'])
    _pp={}
    for f in sorted(_gl.glob('/tmp/od/ticks/*/*/*/*.gz')):
        if f.split('ticks/')[1][:10]<'2026/12/21': continue
        for l in _gz.open(f,'rt'):
            if '"pinp"' in l:
                o=json.loads(l)
                if 't' in o: _pp.setdefault(_nm(o['b']),[]).append((o['t'],o['k'].lower(),o['v']))
    _pn=[]
    for p in _q:
        t=_T(p['commence_time']); c=[x for x in _pp.get(_nm(p['player']),[]) if _K[p['mk']][1] in x[1] and t-8*3600<x[0]<t]
        if not c and (p.get('pin_close') or {}).get('fair') is not None: _pn.append((p,p['pin_close']['fair']*_dec((p.get('mine') or p['best'])['price'])-1))   # recorded by fp_tab MODE=close
        if c:
            L,o,u=max(c)[2]; f=_imp(o)/(_imp(o)+_imp(u)); f=f if p['side']=='Over' else 1-f; _pn.append((p,(f+_adj(p,L))*_dec((p.get('mine') or p['best'])['price'])-1))
    _show('Pinnacle, all',[c for _,c in _pn]); _show('Pinnacle, placed',[c for p,c in _pn if p.get('user_placed')]); print('  Pinnacle prop archive: players',len(_pp),'ticks',sum(map(len,_pp.values())))
except Exception as _e:
    print('prop price check skipped:', _e)
# Dec 21 (user): props vs Pinnacle AT BET TIME, by whether our price beat Pinnacle's fair price
_pb=[(p,(p.get('pin') or p.get('pin_first') or {}).get('ev')) for p in fp]
for _l,_fn in (('>= 0',lambda e:e>=0),('-7% to 0',lambda e:-.07<=e<0),('< -7%',lambda e:e<-.07)):
    _x=[p for p,e in _pb if e is not None and _fn(e)]
    if _x: summ(_x,f'fp pin price {_l}')
# Dec 21: credit pace vs the ~13th reset (keep 3,000 in reserve)
_r=(now.replace(day=1)+dt.timedelta(days=32)).replace(day=1,hour=0,minute=0,second=0,microsecond=0)   # Dec 22 fix: the Odds API resets on the 1st of the month (its FAQ), not the 13th
_nb=load('nbl_lines')   # Dec 26 fix: ev_ledger's number only moves on the scanner's own paid calls; nbl_lines reads the balance every few hours
if (_nb.get('last_pull') or '')>(d.get('last_run') or '') and _nb.get('remaining') is not None: d['credits_left']=_nb['remaining']; print('  real balance',_nb['remaining'],'at',_nb['last_pull'])
_f=2500 if now<dt.datetime(2027,1,1,tzinfo=dt.timezone.utc) else 3000   # user yes, Dec 27 (auto/credits.mjs)
if d.get('credits_left'): _dl=(_r-now).total_seconds()/86400; print(f"CREDIT PACE: {d['credits_left']} left, {_dl:.1f} days to reset -> max {(d['credits_left']-_f)/max(1,_dl):.0f}/day to keep {_f:,}")   # Dec 25 fix: whole days rounded down made the daily limit look too high
# Dec 21 (user yes): WATCH-ONLY ledger for college games Pinnacle does NOT list. The pass ledger (2-5% consensus edge) already logs them (pin_ev null).
# Never alerted. Decide at n>=100 graded: only if ROI CI is above 0 AND true-close CLV (needs consensus close, not yet logged) is positive.
try:
    _W=[p for p in json.load(open('ev_pass_ledger.json'))['picks'] if p['league']=='NCAAB' and p.get('pin_posted') is False and p['status'] in('WIN','LOSS')]   # Dec 21 fix: pin_ev null also covered games Pinnacle posted later
    if _W:
        _v=[p['pnl'] for p in _W]; _n=len(_v); _m=sum(_v)/_n; _s=(sum((x-_m)**2 for x in _v)/max(1,_n-1))**.5
        print(f"WATCH no-Pinnacle NCAAB (consensus 2-5%, never alerted): {sum(p['status']=='WIN' for p in _W)}-{sum(p['status']=='LOSS' for p in _W)} pnl {sum(_v):+.2f}u ROI {_m*100:+.1f}% +-{1.645*_s/_n**.5*100:.0f} | need 100 graded (have {_n})")
except Exception as _e: print('watch ledger err',_e)

# Dec 22: paper logs from the free gap test (S8 off-market props, S9 two-book locks)
try:
    _g=json.load(open('gap_ledger.json')); _p=[p for p in _g['picks'] if p['status'] in('WIN','LOSS')]
    for _n,_f in (('GAP TEST 8%+ (the lead)',lambda p:p['ev']>=.08),('GAP TEST 5-8%',lambda p:p['ev']<.08)):
        _q=[p for p in _p if _f(p)]; print(f"{_n}: {sum(p['status']=='WIN' for p in _q)}-{sum(p['status']=='LOSS' for p in _q)} pnl {sum(p['pnl'] for p in _q):+.2f}u | open {sum(_f(p) and p['status']=='OPEN' for p in _g['picks'])} | still up at a later look {sum(bool(p.get('last_there')) for p in _g['picks'] if _f(p))} (read at 100 graded)")
    _a=_g.get('arbs',[]); print(f"TWO-BOOK LOCKS: {len(_a)} logged, {sum('seen_again' in a for a in _a)} seen again, 1%+ {sum(a['lock']>=.01 for a in _a)}")
except FileNotFoundError: print('gap test: no scan yet')
# Dec 22: CLV with power no-vig for moneylines (proportional flatters underdogs ~2 pts; D22a/D22c)
try:
    if os.path.isdir('/tmp/od/pinnacle'):
        import clv_power as _CP
        _ev = json.load(open('ev_ledger.json'))['picks']; _bc = json.load(open('bet_checks.json'))['checks']; _G = ('WIN', 'LOSS', 'PUSH')
        _ck = lambda p: _bc.get('ev|' + p['pick_id'].replace('ev_', '', 1), {})
        _CP.show('POWER-ML CLV real bets', [p for p in _ev if p.get('bet') and p.get('status') in _G and not _ck(p).get('missing_at')])
        _tb = json.load(open('ev_testbooks_ledger.json'))['picks']
        for _b in ('bet_rivers_co', 'caesars'): _CP.show(f'POWER-ML CLV {_b} verified', [p for p in _tb if p.get('book') == _b and p.get('verified') and p.get('status') in _G])
except Exception as e: print('power CLV skipped:', e)
# Dec 23 (user request): the nightly run clears yesterday's finished bets off the app's Your bets card (your_bets.json); it saves itself
try:
    import subprocess; print(subprocess.run(['python3','auto/clear_bets.py','push'],capture_output=True,text=True).stdout.strip())
except Exception as e: print('YOUR BETS NOT CLEARED:',e)

# SC1 (Dec 30): live read of early vs pre-tip NBA props, with the projection as it stood at that moment. Value = our price at BET NOW vs the US no-vig close at the same line. Read at 100 per group.
try:
    import json as _j, datetime as _d
    _t=lambda x:_d.datetime.fromisoformat(x.replace('Z','+00:00')); _dc=lambda o:1+o/100 if o>0 else 1+100/-o; _G={'6+ h before tip':[],'2 to 6 h':[],'under 2 h':[]}
    for p in _j.load(open('fp_ledger.json'))['picks']:
        if p.get('sport','NBA')!='NBA' or not p.get('bet_now_at'): continue
        h=(_t(p['commence_time'])-_t(p['bet_now_at'])).total_seconds()/3600; _G['6+ h before tip' if h>=6 else '2 to 6 h' if h>=2 else 'under 2 h'].append(p)
    for k,P in _G.items():
        c=[p['close_p_market']*_dc((p.get('mine') or p['best'])['price'])-1 for p in P if p.get('close_p_market') and p.get('close_line')==p['line']]; m=sum(c)/len(c) if c else 0; se=(sum((x-m)**2 for x in c)/max(1,len(c)-1)/len(c))**.5 if len(c)>1 else 0
        print(f"PROP TIMING {k:16s} BET NOW n={len(P):3d} {sum(p['status']=='WIN' for p in P)}-{sum(p['status']=='LOSS' for p in P)} | price vs close {100*m:+.1f}% +-{164.5*se:.1f} (n={len(c)}, read at 100)")
except Exception as e: print('prop timing not read:',e)
