# J8 (Dec 21 2026): do FantasyPros projections add to the market price for ALL listed players? Rows from the git history of fp_today.json.
# Usage: python3 fp_all_players.py extract   -> /tmp/model/fp_all.json ;  python3 fp_all_players.py score <box file with BOX lines>
import subprocess, json, sys, math, re, unicodedata, collections, numpy as np
pn=lambda x: re.sub(r'\s+',' ',re.sub(r'\b(jr|sr|ii|iii|iv)\b','',re.sub(r'[^a-z ]','',''.join(c for c in unicodedata.normalize('NFD',x) if not unicodedata.combining(c)).lower()))).strip()
if sys.argv[1]=='extract':
    R={}
    for h in subprocess.run(['git','log','--reverse','--format=%H','--','fp_today.json'],capture_output=True,text=True).stdout.split():
        try: J=json.loads(subprocess.run(['git','show',f'{h}:fp_today.json'],capture_output=True,text=True).stdout)
        except Exception: continue
        for r in J.get('rows') or []:
            if r.get('side') in('Over','Under') and r.get('p_market') is not None and r.get('p_model') is not None and r.get('mk','').startswith('player_') and (r.get('sport') or 'NBA')=='NBA':
                R[(r['event_id'],pn(r['player']),r['mk'])]={k:r.get(k) for k in('game','commence_time','player','mk','line','proj','minutes','gap','p_model','p_market','n_books')}
                v=R[(r['event_id'],pn(r['player']),r['mk'])]
                if r['side']=='Under': v['p_model'],v['p_market'],v['gap']=1-v['p_model'],1-v['p_market'],-v['gap']   # stored file keeps mostly the favoured side; convert to Over terms
    json.dump(list(R.values()),open('/tmp/model/fp_all.json','w')); print(len(R),collections.Counter(v['commence_time'][:10] for v in R.values())); sys.exit()
R=json.load(open('/tmp/model/fp_all.json')); box=collections.defaultdict(dict)
for l in open(sys.argv[2]):
    if 'BOX ' in l:
        d,t,n,pts,reb,ast,th,mn=json.loads(l.split('BOX ',1)[1]); box[pn(n)][d[:13]]=dict(player_points=pts,player_rebounds=reb,player_assists=ast,player_threes=th,mn=mn)
import datetime as dt; T=lambda s: dt.datetime.fromisoformat(s.replace('Z','+00:00'))
rows=[]; no=0; dnp=0
for r in R:
    c=[v for k,v in box.get(pn(r['player']),{}).items() if abs((T(k+':00:00+00:00')-T(r['commence_time'])).total_seconds())<5*3600]
    if not c: no+=1; continue
    if not c[0]['mn']: dnp+=1; continue
    x=c[0][r['mk']]
    if x==r['line']: continue
    rows.append((r['commence_time'],r['game'],x>r['line'],r['p_market'],min(max(r['p_model'],.01),.99),r['gap'],r['mk'],r['player']))
rows.sort(); print('rows graded',len(rows),'no box',no,'did not play',dnp,'games',len({(a[0],a[1]) for a in rows}))
Lg=lambda p: np.log(p/(1-p)); W=np.array([a[2] for a in rows],float); M=np.array([a[3] for a in rows]); F=np.array([a[4] for a in rows]); G=np.array([a[5] for a in rows]); gm=np.array([a[0]+a[1] for a in rows])
def ll(ix,w): q=1/(1+np.exp(-(Lg(M[ix])+w*(Lg(F[ix])-Lg(M[ix]))))); return -np.mean(W[ix]*np.log(q)+(1-W[ix])*np.log(1-q))
ws=np.arange(-.3,1.01,.01); fit=lambda ix: ws[np.argmin([ll(ix,w) for w in ws])]
days=sorted({a[0][:10] for a in rows}); cut=days[int(.6*len(days))]; tr=np.array([i for i,a in enumerate(rows) if a[0][:10]<cut]); ho=np.array([i for i,a in enumerate(rows) if a[0][:10]>=cut])
w=fit(tr); print(f'train n={len(tr)} w={w:+.2f} | holdout n={len(ho)} log loss market {ll(ho,0):.4f} blend {ll(ho,w):.4f} model {ll(ho,1):.4f} | w on holdout {fit(ho):+.2f}, all {fit(np.arange(len(rows))):+.2f}')
ug=sorted(set(gm)); by={g:np.where(gm==g)[0] for g in ug}; rng=np.random.default_rng(0)
b=[fit(np.concatenate([by[ug[i]] for i in rng.integers(0,len(ug),len(ug))])) for _ in range(300)]; print('w 90% (by game)',np.percentile(b,[5,95]))
s=np.sign(G); hit=np.where(s>0,W,1-W); mk=np.where(s>0,M,1-M); fm=np.where(s>0,F,1-F)
for a,z in((0,.1),(.1,.2),(.2,.35),(.35,9)):
    ix=(abs(G)>=a)&(abs(G)<z); d=hit[ix]-mk[ix]; print(f'gap {a:.2f}-{z}: n={ix.sum()} FP side won {hit[ix].mean():.3f} market {mk[ix].mean():.3f} FP {fm[ix].mean():.3f} diff {100*d.mean():+.1f} ±{164.5*d.std()/max(1,ix.sum())**.5:.1f} pts')
print('Over rate all',W.mean(),'market',M.mean())
for n,ix in(('all',np.arange(len(rows))),('train',tr),('holdout',ho)):
    d=hit[ix]-mk[ix]; gs=[d[gm[ix]==g] for g in set(gm[ix])]; bb=[np.mean(np.concatenate([gs[i] for i in rng.integers(0,len(gs),len(gs))])) for _ in range(500)]
    print(f'FP side minus market, {n}: n={len(ix)} {100*d.mean():+.1f} pts (90% by game {100*np.percentile(bb,5):+.1f}..{100*np.percentile(bb,95):+.1f}); needs about +2.3 to cover the vig')
