# J8 RE-TEST (pre-registered Dec 21 2026, run Dec 30): FantasyPros side vs the market on props with gap 10-35%, games Dec 21 on. PASS = side minus market >= +3 pts, by-game 90% interval above 0, n >= 400.
# Rows = git history of fp_today.json (opened with auto/lock.mjs), last version before tip; results = odds-data papi_props/box. Usage: python3 j8_retest.py   (repo root, needs /tmp/od and git history back to Dec 20)
import subprocess, json, re, unicodedata, collections, os, datetime as dt, numpy as np
pn=lambda x: re.sub(r'\s+',' ',re.sub(r'\b(jr|sr|ii|iii|iv)\b','',re.sub(r'[^a-z ]','',''.join(c for c in unicodedata.normalize('NFD',x) if not unicodedata.combining(c)).lower()))).strip()
JS="""import {open,isLocked,loadKey} from './auto/lock.mjs';import {execFileSync as x} from 'node:child_process';const k=loadKey();
for(const l of x('git',['log','--reverse','--format=%H %cI','--since=2026-12-20T12:00:00Z','HEAD','--','fp_today.json'],{encoding:'utf8'}).trim().split('\\n')){const [h,t]=l.split(' ');try{let s=x('git',['show',h+':fp_today.json'],{encoding:'utf8',maxBuffer:1<<28});if(isLocked(s))s=open(s,k);const J=JSON.parse(s);console.log(JSON.stringify([t,J.rows||[]]))}catch(e){console.error('skip',h.slice(0,8),e.message.slice(0,60))}}"""
T=lambda s: dt.datetime.fromisoformat(s.replace('Z','+00:00')); R={}; nv=0
for l in subprocess.run(['node','--input-type=module','-e',JS],capture_output=True,text=True).stdout.splitlines():
    t,rows=json.loads(l); nv+=1
    for r in rows:
        if r.get('side') in('Over','Under') and r.get('p_market') is not None and r.get('p_model') is not None and r.get('mk','').startswith('player_') and (r.get('sport') or 'NBA')=='NBA' and r['commence_time']>='2026-12-21T12' and T(t)<T(r['commence_time']):
            R[(r['event_id'],pn(r['player']),r['mk'])]=r
IX=dict(player_points=3,player_rebounds=4,player_assists=5,player_threes=6); out=[]; miss=collections.Counter()
for r in R.values():
    d=(T(r['commence_time'])-dt.timedelta(hours=5)).strftime('%Y-%m-%d'); f=f'/tmp/od/papi_props/box/{d}.json'
    if not os.path.exists(f): miss['no box file '+d]+=1; continue
    b=[x for x in json.load(open(f)) if pn(x[2])==pn(r['player'])]
    if not b or not b[0][7]: miss['did not play or no name']+=1; continue
    if r['mk'] not in IX: miss[r['mk']]+=1; continue
    v=b[0][IX[r['mk']]]
    if v==r['line']: continue
    out.append((r['game']+d,d,(v>r['line'])==(r['side']=='Over'),r['p_market'],r['p_model'],abs(r['gap']),r['mk'],r['side']))
print('versions',nv,'props',len(R),'graded',len(out),dict(miss)); rng=np.random.default_rng(0)
def show(n,S):
    if not S: print(n,'n=0'); return
    g=collections.defaultdict(list)
    for a in S: g[a[0]].append(a[2]-a[3])
    G=list(g.values()); bb=[np.mean(np.concatenate([G[i] for i in rng.integers(0,len(G),len(G))])) for _ in range(2000)]
    print(f'{n:28s} n={len(S)} games={len(G)} won {np.mean([a[2] for a in S]):.3f} market {np.mean([a[3] for a in S]):.3f} diff {100*np.mean([a[2]-a[3] for a in S]):+.1f} pts, 90% by game {100*np.percentile(bb,5):+.1f}..{100*np.percentile(bb,95):+.1f}')
show('MAIN gap 10-35%',[a for a in out if .1<=a[5]<.35])
for lo,hi in((0,.1),(.1,.2),(.2,.35),(.35,9)): show(f'gap {lo}-{hi}',[a for a in out if lo<=a[5]<hi])
print(sorted(collections.Counter(a[1] for a in out).items()))
# Added after the result (Gemini's critique: projections are averages, lines are middles, so Overs could look too good). Description, not a new rule.
for sd in('Over','Under'): show(f'gap 10-35% {sd}',[a for a in out if .1<=a[5]<.35 and a[7]==sd])
