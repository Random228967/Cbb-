# Dec 21 2026: J1 prop calibration, J2 prop closes, J3 DK/FD middles, J4 college-spread + AGREE_PIN checks, J5 CLV of all real game bets.
# Usage (repo root): python3 research/model_study/day1221.py   (needs /tmp/od = odds-data worktree)
import json, math, sys, os, glob, collections, io, contextlib, re
import numpy as np
sys.argv = [sys.argv[0], '/tmp/od']; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
with contextlib.redirect_stdout(io.StringIO()):
    import clv_recheck as C
dec = C.dec; lg = lambda p: math.log(p/(1-p)); sg = lambda x: 1/(1+math.exp(-x))
def ci(v): 
    v=np.array(v,float); return f"{100*v.mean():+.1f}% ±{164.5*v.std(ddof=1)/math.sqrt(len(v)):.1f}" if len(v)>1 else 'n/a'
F = json.load(open('fp_ledger.json'))['picks']
R = sorted([p for p in F if p['status'] in('WIN','LOSS') and p.get('p_market') and p.get('p_model')], key=lambda p:p['commence_time'])
def ll(rows,w):
    t=0
    for p in rows:
        q=sg(lg(p['p_market'])+w*(lg(p['p_model'])-lg(p['p_market']))); t+=math.log(q if p['status']=='WIN' else 1-q)
    return -t/len(rows)
print('== J1 prop calibration n',len(R)); k=int(.6*len(R)); a,b=R[:k],R[k:]
for n,S in(('all',R),('train',a),('hold',b)):
    win=np.mean([p['status']=='WIN' for p in S]); print(f"  {n:5s} n={len(S)} won {win:.3f} | market said {np.mean([p['p_market'] for p in S]):.3f} | FP model said {np.mean([p['p_model'] for p in S]):.3f} | ROI at our price {ci([(dec((p.get('mine') or p['best'])['price'])-1) if p['status']=='WIN' else -1 for p in S])}")
ws=np.arange(-.5,1.01,.01); w=ws[np.argmin([ll(a,x) for x in ws])]
print(f"  best w on train {w:+.2f} | holdout log loss market {ll(b,0):.4f} blend {ll(b,w):.4f} model alone {ll(b,1):.4f}; best w on all {ws[np.argmin([ll(R,x) for x in ws])]:+.2f}")
bs=[]; rng=np.random.default_rng(1)
for _ in range(400):
    s=[R[i] for i in rng.integers(0,len(R),len(R))]; bs.append(ws[::5][np.argmin([ll(s,x) for x in ws[::5]])])
print('  w 90% bootstrap', np.percentile(bs,[5,95]))
for n,S in(('you placed',[p for p in R if p.get('user_placed')]),('not placed',[p for p in R if not p.get('user_placed')])):
    print(f"  {n}: n={len(S)} won {np.mean([p['status']=='WIN' for p in S]):.3f} market {np.mean([p['p_market'] for p in S]):.3f} FP {np.mean([p['p_model'] for p in S]):.3f}")
for n,fn in(('Over',lambda p:p['side']=='Over'),('Under',lambda p:p['side']=='Under')):
    S=[p for p in R if fn(p)]; print(f"  {n}: n={len(S)} won {np.mean([p['status']=='WIN' for p in S]):.3f} market {np.mean([p['p_market'] for p in S]):.3f}")
print('== J2 prop closes'); fav=collections.Counter()
for p in F:
    if p.get('close_line') is None: continue
    d=(p['close_line']-p['line'])*(1 if p['side']=='Over' else -1)
    pr=dec((p.get('mine') or p['best'])['price'])-dec(p['close_price']) if p.get('close_price') else 0
    s=1 if d>0 or (d==0 and pr>1e-9) else -1 if d<0 or (d==0 and pr<-1e-9) else 0
    for key in('all',p.get('line_size') or 'untagged','user' if p.get('user_placed') else 'not placed', p['commence_time'][:10], 'LINE moved' if d else 'price only'): fav[(key,s)]+=1
for key in sorted({k for k,_ in fav}): print(f"  {key:12s} our way {fav[(key,1)]} against {fav[(key,-1)]} same {fav[(key,0)]}")
print('== J4 NCAAB spreads vs totals vs ML')
def fc(p):
    g,s=C.find(p); f=C.fair_close(p,g,s) if g else None
    return None if f is None else f*dec(C.gprice(p))-1
allp=[]
for f in('ev_ledger','ev_pin_ledger','ev_pass_ledger','ev_testbooks_ledger'):
    for p in json.load(open(f+'.json'))['picks']:
        if p.get('status') in('WIN','LOSS','PUSH') and p['league']=='NCAAB': p['_f']=f; p['_c']=fc(p); allp.append(p)
bc=json.load(open('bet_checks.json'))['checks']
def miss(p): return bc.get('ev|'+p['pick_id'].replace('ev_','',1),{}).get('missing_at')
for name,S in(('ev ledger',[p for p in allp if p['_f']=='ev_ledger']),('all 4 ledgers',allp),('verified/real only',[p for p in allp if (p.get('bet') and not miss(p)) or p.get('avail')])):
    for mk in 'stm':
        s=[p for p in S if p['mk']==mk]; c=[p['_c'] for p in s if p['_c'] is not None]
        if s: print(f"  {name:18s} {mk} {sum(p['status']=='WIN' for p in s)}-{sum(p['status']=='LOSS' for p in s)} ROI {ci([p['pnl'] for p in s])} | true-close CLV {ci(c)} (n={len(c)})")
ag=[p for p in allp if p['_f']=='ev_ledger' and p.get('agree_rule') and p.get('pin_ev') is not None]
for n,S in(('AGREE pin 2.0-2.5%',[p for p in ag if p['pin_ev']<.025]),('AGREE pin >=2.5%',[p for p in ag if p['pin_ev']>=.025])):
    c=[p['_c'] for p in S if p['_c'] is not None]; print(f"  {n}: n={len(S)} W {sum(p['status']=='WIN' for p in S)} CLV {ci(c)} (n={len(c)})")
print('== J5 all real game bets (Pinnacle archive from ~Dec 10)')
B=json.load(open('real_bets.json'))['bets']; out=[]
for b in B:
    s=b['selection'].split('(Bet')[0].strip(); mm=b['matchup']
    if b['sport'] not in('NCAAM','NBA') or b['date']<'2026-12-10' or b['type'] in('Player props','Parlay','Parlay / SGP','Live','Other') or b['type'].startswith('Props') or not b['odds']: continue
    m=re.search(r'(Over|Under) ([\d.]+)',s); q=re.match(r'(.*?) ([+-][\d.]+)$',s); best=[]
    for g in C.arch:
        if g['lg'] not in('NCAAB','NBA'): continue
        d=(C.P(g['start'])-C.dt.timedelta(hours=5)).date().isoformat()
        if abs((C.dt.date.fromisoformat(d)-C.dt.date.fromisoformat(b['date'])).days)>1: continue
        names=(g['home'],g['away'])
        def th(x,y): 
            x=re.sub(r'^#\d+ ','',x); return C.hit(x,y)
        if m:
            parts=re.sub(r' (Over|Under).*','',mm).split(' @ ')
            if len(parts)==2 and any(th(parts[0],n) for n in names) and any(th(parts[1],n) for n in names): best.append((g,'t',m[1].lower(),float(m[2])))
        else:
            t=q[1] if q else s.replace(' ML','')
            for sd,n in(('home',g['home']),('away',g['away'])):
                if th(t.replace(' Trojans',''),n): best.append((g,'s' if q else 'm',sd,float(q[2]) if q else None))
    best=[x for x in best if x[0]['close'].get(x[1])]
    ds=[x for x in best if (C.P(x[0]['start'])-C.dt.timedelta(hours=5)).date().isoformat()==b['date']] or best
    if not ds: out.append((b,None)); continue
    g,mk,side,L=ds[0]; f=C.fair_close({'mk':mk,'side':side,'line':L,'league':g['lg']},g,False)
    out.append((b,None if f is None else f*dec(b['odds'])-1))
ok=[(b,c) for b,c in out if c is not None]
for b,c in out: print('   ',b['date'],b['book'][:3],b['selection'][:42],b['odds'],b['result'],'boost' if b['boost'] else '', 'CLV n/a' if c is None else f'{100*c:+.1f}%')
nb=[c for b,c in ok if not b['boost']]; print('  unboosted CLV',ci(nb),'n',len(nb),'| stake-weighted',round(100*sum(c*b['wager'] for b,c in ok if not b['boost'])/sum(b['wager'] for b,c in ok if not b['boost']),2),'%')
for n,fn in(('totals',lambda b:'Over' in b['selection'] or 'Under' in b['selection']),('sides',lambda b:not('Over' in b['selection'] or 'Under' in b['selection']))):
    v=[c for b,c in ok if fn(b) and not b['boost']]; print('  ',n,ci(v),len(v))
