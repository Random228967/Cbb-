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
countable=[p for p in real if not chk(p).get('missing_at')]
stuck(summ(countable,'REAL bets (excl. missing)'),'ev')
summ(placed,'  ticked placed')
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
        _r = []
        for p in _ev:
            if p.get('agree_rule') and p.get('alerted_at') and p.get('book') in ('draftkings', 'fanduel'):
                g, sw = _C.find(p); f = _C.fair_close(p, g, sw) if g else None
                if f is not None: _r.append(f * _C.dec(_C.gprice(p)) - 1)
        if _r:
            m = sum(_r) / len(_r)
            print(f"25-ALERT RULE: {len(_r)}/25 verified DK/FD AGREE alerts, true-close CLV {m:+.3f}" + ("  -> RULE TRIGGERED: set auto/notify.json agree_alerts='paused' and tell the user" if len(_r) >= 25 and m < 0 else ""))
except Exception as e:
    print('true-close CLV check skipped:', e)

# Line-gap bands (Dec 18 decision): research-only. Live guard stays at 2.0 pts until this shows a real difference.
try:
    _gb = {}
    for _p in ev:
        if _p.get('mk') not in ('s', 't') or _p.get('line_gap') is None or _p.get('pin_close_fair') is None or _p.get('price') is None: continue
        _g = float(_p['line_gap']); _k = '0-1' if _g <= 1 else ('1-1.5' if _g <= 1.5 else ('1.5-2' if _g < 2 else ('2' if _g == 2 else '>2')))
        _gb.setdefault(_k, []).append(_p['pin_close_fair'] * (1 + (_p['price'] / 100 if _p['price'] > 0 else 100 / -_p['price'])) - 1)
    for _k in ['0-1', '1-1.5', '1.5-2', '2', '>2']:
        _v = _gb.get(_k, [])
        if _v: print(f"LINE-GAP BAND {_k:>6}: n={len(_v):3d} CLV vs Pinnacle close {100*sum(_v)/len(_v):+.1f}% (need n>=30 per band before any rule change)")
except Exception as _e:
    print('line-gap band report skipped:', _e)
