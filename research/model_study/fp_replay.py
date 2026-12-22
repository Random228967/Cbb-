# Dec 21 2026 (user: "just backtest it"): replay the BET NOW rule on EVERY saved props scan (git history of fp_today.json), first qualifying look per prop.
# Rule as live: line 3+, 35%+ edge at our book, projection 20%+ past the line, 20+ min, 4+ books, not an early-preview row. Usage: fp_replay.py <BOX file>
import subprocess,json,sys,re,unicodedata,collections,random,datetime as dt
pn=lambda x: re.sub(r'\s+',' ',re.sub(r'\b(jr|sr|ii|iii|iv)\b','',re.sub(r'[^a-z ]','',''.join(c for c in unicodedata.normalize('NFD',x) if not unicodedata.combining(c)).lower()))).strip()
AL={'nic claxton':'nicolas claxton','herb jones':'herbert jones','bub carrington':'carlton carrington'}; cn=lambda x: AL.get(pn(x),pn(x))
dec=lambda o:1+(o/100 if o>0 else 100/-o); T=lambda s: dt.datetime.fromisoformat(s.replace('Z','+00:00'))
box=collections.defaultdict(dict)
for l in open(sys.argv[1]):
    if 'BOX ' in l:
        d,t,n,pts,reb,ast,th,mn=json.loads(l.split('BOX ',1)[1]); box[cn(n)][d[:13]]=dict(player_points=pts,player_rebounds=reb,player_assists=ast,player_threes=th,mn=mn)
R={}; scans=0
for h in subprocess.run(['git','log','--reverse','--format=%H','--','fp_today.json'],capture_output=True,text=True).stdout.split():
    try: J=json.loads(subprocess.run(['git','show',f'{h}:fp_today.json'],capture_output=True,text=True).stdout)
    except Exception: continue
    scans+=1; at=J.get('generated_at')
    for r in J.get('rows') or []:
        m=r.get('mine')
        if (r.get('sport') or 'NBA')!='NBA' or not m or m.get('price') is None or r.get('p_model') is None or r.get('p_market') is None or r.get('early'): continue
        if at and T(at)>=T(r['commence_time']): continue
        k=(r['event_id'],cn(r['player']),r['mk'],r['side'])
        q=dict(k=k,at=at,e=r['p_model']*dec(m['price'])-1,pm=r['p_market'],ev=r['p_market']*dec(m['price'])-1,price=m['price'],book=m.get('book'),line=r['line'],gap=r['gap'],min=r['minutes'],nb=r['n_books'],ct=r['commence_time'],side=r['side'],mk=r['mk'],pl=r['player'],state=r.get('bet_state'))
        R.setdefault(k,[]).append(q)
L=json.load(open('fp_ledger.json'))['picks']; logged={(p['event_id'],cn(p['player']),p['mk'],p['side']) for p in L if not p.get('user_only')}
def res(q):
    c=[v for d,v in box.get(cn(q['pl']),{}).items() if abs((T(d+':00:00+00:00')-T(q['ct'])).total_seconds())<5*3600]
    if not c: return None
    if not c[0]['mn']: return 'dnp'
    m=c[0][q['mk']]-q['line']; m=m if q['side']=='Over' else -m
    return 0 if m==0 else dec(q['price'])-1 if m>0 else -1
def ok(q,edge=.35,line=3): return q['line']>=line and q['e']>=edge and q['gap']>=.2 and q['min']>=20 and q['nb']>=4
random.seed(2)
def show(n,G):
    G=[(q,res(q)) for q in G]; miss=sum(r is None for _,r in G); dnp=sum(r=='dnp' for _,r in G); G=[(q,r) for q,r in G if r not in(None,'dnp')]
    if len(G)<3: print(f'{n:46s} n={len(G)}'); return
    g=collections.defaultdict(list); [g[q['k'][0]].append(r) for q,r in G]; K=list(g); b=[]
    for _ in range(3000): S=[x for _ in K for x in g[random.choice(K)]]; b.append(sum(S)/len(S))
    b.sort(); w=sum(r>0 for _,r in G); l=sum(r<0 for _,r in G)
    print(f"{n:46s} n={len(G)} {w}-{l} (market expected {sum(q['pm'] for q,_ in G):.1f}) units {sum(r for _,r in G):+.1f} ROI {100*sum(r for _,r in G)/len(G):+.1f}% 90% [{100*b[150]:+.0f},{100*b[2850]:+.0f}] price {100*sum(q['ev'] for q,_ in G)/len(G):+.1f}% | {len(K)} games, dnp {dnp}, no result {miss}")
if __name__=='__main__':
    Q=[next(q for q in v if ok(q)) for v in R.values() if any(ok(q) for q in v)]
    print('scans',scans,'props seen',len(R),'qualified',len(Q),collections.Counter(q['ct'][:10] for q in Q))
    show('BET NOW rule, all',Q); show('  already in the test ledger',[q for q in Q if q['k'] in logged]); show('  NEVER logged (new evidence)',[q for q in Q if q['k'] not in logged])
    show('  scanned before Dec 18',[q for q in Q if q['at']<'2026-12-18T05']); show('  scanned Dec 18 on',[q for q in Q if q['at']>='2026-12-18T05'])
    for a in(-.02,-.05,-.07): show(f'  price no worse than {a:.0%}',[q for q in Q if q['ev']>=a-1e-9])
    show('  price worse than -7%',[q for q in Q if q['ev']<-.07])
    show('  Overs',[q for q in Q if q['side']=='Over']); show('  Unders',[q for q in Q if q['side']=='Under'])
    for a,b in((.0,.1),(.1,.2),(.2,.35),(.35,9)): show(f'edge {a:.0%}-{b:.0%} (line 3+, first look)',[v[0] for v in R.values() if v[0]['line']>=3 and a<=v[0]['e']<b and v[0]['min']>=20 and v[0]['nb']>=4])
