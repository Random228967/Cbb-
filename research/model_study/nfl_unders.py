import json,gzip,glob,re,csv,io,collections,statistics as st,random,sys,unicodedata
random.seed(5); R=sys.argv[1]; Y=int(sys.argv[2]) if len(sys.argv)>2 else 2026
NM={}
for l in list(open('/tmp/w/nn2.log',errors='replace'))+list(open('/tmp/w/nn.log',errors='replace')):
    m=re.search(r'NN (\[.*\])',l)
    if m: NM.update({a:b for a,b in json.loads(m[1])})
SUF=re.compile(r'\b(jr|sr|ii|iii|iv|v)\b')
def nz(s): s=unicodedata.normalize('NFKD',s).encode('ascii','ignore').decode().lower(); s=re.sub(r"[.'’]",'',s).replace('-',' '); return ' '.join(SUF.sub('',s).split())
AL={'cameron ward':'cam ward','cameron skattebo':'cam skattebo','chigoziem okonokwo':'chig okonkwo','chig okonokwo':'chig okonkwo','jacory merritt':'jacory croskey merritt','reginald virgil':'reggie virgil'}
def fl(s): a=s.split(','); n=nz((a[1]+' '+a[0]) if len(a)>1 else s); return AL.get(n,n)
rd=lambda f:list(csv.DictReader(io.StringIO(gzip.open(f,'rt').read())))
ST=rd(f'{R}/stats_player_week_{Y}.csv.gz'); SN=rd(f'{R}/snap_counts_{Y}.csv.gz')
TM={'Arizona Cardinals':'ARI','Atlanta Falcons':'ATL','Baltimore Ravens':'BAL','Buffalo Bills':'BUF','Carolina Panthers':'CAR','Chicago Bears':'CHI','Cincinnati Bengals':'CIN','Cleveland Browns':'CLE','Dallas Cowboys':'DAL','Denver Broncos':'DEN','Detroit Lions':'DET','Green Bay Packers':'GB','Houston Texans':'HOU','Indianapolis Colts':'IND','Jacksonville Jaguars':'JAX','Kansas City Chiefs':'KC','Las Vegas Raiders':'LV','Los Angeles Chargers':'LAC','Los Angeles Rams':'LA','Miami Dolphins':'MIA','Minnesota Vikings':'MIN','New England Patriots':'NE','New Orleans Saints':'NO','New York Giants':'NYG','New York Jets':'NYJ','Philadelphia Eagles':'PHI','Pittsburgh Steelers':'PIT','San Francisco 49ers':'SF','Seattle Seahawks':'SEA','Tampa Bay Buccaneers':'TB','Tennessee Titans':'TEN','Washington Commanders':'WAS'}
# weekly results by (home-away pair, name)
f=lambda r,k:float(r.get(k) or 0)
S=collections.defaultdict(list); 
for r in ST: S[frozenset((r['team'],r['opponent_team'])),nz(r['player_display_name'])].append((int(r['week']),dict(PY=f(r,'passing_yards'),RY=f(r,'rushing_yards'),CY=f(r,'receiving_yards'),RC=f(r,'receptions'),RA=f(r,'carries'),PA=f(r,'attempts'),PC=f(r,'completions')),r['position']))
P=collections.defaultdict(dict)
for r in SN: P[frozenset((r['team'],r['opponent'])),nz(r['player'])][int(r['week'])]=(f(r,'offense_snaps'),r['position'])
pairs=collections.defaultdict(set)
for r in SN: pairs[frozenset((r['team'],r['opponent']))].add(int(r['week']))
G=[]
for fn in sorted(glob.glob(f'{R}/2*.json.gz')):
    d=json.load(gzip.open(fn)); 
    if d.get('v')!=2: continue
    G.append((fn.split('/')[-1][:10],d))
print('games',len(G)); days=[g[0] for g in G]
import datetime as dt
wk1=dt.date(2026,9,8) if Y==2026 else dt.date(2025,9,2)
NN=collections.defaultdict(list); DNP=[]; B=[]; miss=collections.Counter(); H3=5; HC=9
for day,d in G:
    pr=frozenset((TM[d['home']],TM[d['away']])); W=(dt.date(*map(int,day.split('-')))-wk1).days//7+1
    if W not in pairs[pr]: miss['game not in results']+=1; continue
    T=collections.defaultdict(lambda:collections.defaultdict(list))
    for k,(o,u) in d['rows'].items():
        p,mk,l,b=k.split('|'); T[p,mk][b].append((float(l),o,u))
    for (p,mk),bk in T.items():
        nm=NM.get(p) or (d['names'].get(p) or '')
        if not nm: miss['no name']+=1; NN[p].append((day,mk,len(bk))); continue
        n=fl(nm); sr=[x for x in S.get((pr,n),[]) if x[0]==W]; ps=P.get((pr,n),{}).get(W)
        def main(rows,i):
            c=[(abs(1/o[i]-1/u[i]),l,o[i],u[i]) for l,o,u in rows if o[i] and u[i]]; return min(c)[1:] if c else None
        L={b:main(v,H3) for b,v in bk.items()}; L={b:v for b,v in L.items() if v}
        mine={b:v for b,v in L.items() if b in('draftkings','fanduel','fanatics')}
        if not mine: continue
        if not sr and not (ps and ps[0]>0): miss['did not play / no match']+=1; DNP.append((W,n,mk,day)); continue
        res=sr[0][1][mk] if sr else 0.; pos=sr[0][2] if sr else ps[1]
        def fair(side,line,i,skip):   # no-vig median of the other books at the same line
            v=[]
            for b,rows in bk.items():
                if b==skip: continue
                for l,o,u in rows:
                    if l==line and o[i] and u[i]: a=1/o[i];c=1/u[i]; v.append((c if side=='U' else a)/(a+c))
            return st.median(v) if len(v)>=2 else None
        for side in 'UO':
            c=[((v[0] if side=='U' else -v[0]),v[2] if side=='U' else v[1],b,v[0]) for b,v in mine.items() if 1.8<=(v[2] if side=='U' else v[1])<=2.3]
            if not c: continue
            _,px,b,l=max(c); w=res<l if side=='U' else res>l; pu=res==l; fc=fair(side,l,HC,b); f3=fair(side,l,H3,b)
            B.append(dict(g=d['id'],W=W,p=n,mk=mk,pos=pos,side=side,l=l,px=px,b=b,r=0 if pu else px-1 if w else -1,w=None if pu else w,clv=None if fc is None else fc*px-1,ev=None if f3 is None else f3*px-1,f3=f3))
print({k:v for k,v in miss.items() if not k.startswith('   ')}); json.dump(B,open('/tmp/w/nflbets.json','w'))
def rep(n,X,q=.9):
    if len(X)<20: print(f'{n}: only {len(X)}'); return
    w=sum(x['w'] is True for x in X); l=sum(x['w'] is False for x in X); r=sum(x['r'] for x in X)/len(X); D=collections.defaultdict(list); [D[x['g']].append(x['r']) for x in X]; V=[(sum(v),len(v)) for v in D.values()]; bs=[]
    for _ in range(3000): s=random.choices(V,k=len(V)); bs.append(sum(a for a,_ in s)/sum(c for _,c in s))
    bs.sort(); a=(1-q)/2; c=[x['clv'] for x in X if x['clv'] is not None]; f=[x for x in X if x['f3'] is not None and x['w'] is not None]
    cd=collections.defaultdict(list); [cd[x['g']].append(x['clv']) for x in X if x['clv'] is not None]; cv=list(cd.values()); cb=sorted(sum(map(sum,z))/sum(map(len,z)) for z in (random.choices(cv,k=len(cv)) for _ in range(800))) if cv else [0]*800
    print(f"{n}: {w}-{l} {w/(w+l):.1%} avg {st.mean(x['px'] for x in X):.3f} ROI {r:+.1%} [{bs[int(3000*a)]:+.1%},{bs[int(3000*(1-a))-1]:+.1%}] | value vs close {st.mean(c) if c else 0:+.1%} [{cb[40]:+.1%},{cb[759]:+.1%}] n{len(c)} | won {sum(x['w'] for x in f)/max(1,len(f)):.1%} vs no-vig {st.mean(x['f3'] for x in f) if f else 0:.1%} (n{len(f)})")
M=('CY','RC','RY','PY'); U=[x for x in B if x['side']=='U' and x['mk'] in M]; O=[x for x in B if x['side']=='O' and x['mk'] in M]
rep('N1 PRIMARY all Unders',U); N2=[x for x in U if x['mk']=='CY' and x['pos'] in('RB','FB','HB')]; rep('N2 RB rec yds Under (95%)',N2,.95); N3=[x for x in U if x['mk']=='CY' and x['l']<=19.5]; rep('N3 rec yds <=19.5 Under (95%)',N3,.95)
print('--context'); rep('mirror Overs',O)
for m in M+('RA','PA','PC'): rep('Under '+m,[x for x in B if x['side']=='U' and x['mk']==m]); rep('  Over '+m,[x for x in B if x['side']=='O' and x['mk']==m])
for b in('draftkings','fanduel','fanatics'): rep('Under '+b,[x for x in U if x['b']==b])
for a,c in((1,4),(5,8),(9,12),(13,16)): rep(f'Under weeks {a}-{c}',[x for x in U if a<=x['W']<=c])
for p in('QB','RB','WR','TE'): rep('Under '+p,[x for x in U if x['pos']==p])
print('\n--checks'); print('no-play sample',random.sample(DNP,min(14,len(DNP))),len(set(x[:2] for x in DNP)))
for w in range(1,17):
    X=[x for x in U if x['W']==w]
    if X: print('wk',w,'n',len(X),'Under win',round(sum(x['w'] is True for x in X)/max(1,sum(x['w'] is not None for x in X)),3),end=' | ')
allp=collections.defaultdict(set); [allp[n].add(k) for k,n in S]; un=[x for x in set((a,b) for a,b,_,_ in DNP)]
print('\nno-play players with NO stats all season (possible name mismatch):',sorted({n for _,n in un if n not in allp})[:25])
hh=[x for x in B if x['p']=='hunter henry' and x['W']==15 and x['mk']=='CY']; print('Hunter Henry Dec 21 (known result 40, our Under 26.5 lost):',[(x['side'],x['l'],x['px'],x['b'],x['w']) for x in hh])

print('unnamed ids',len(NN),[(p,len(v),v[0],v[-1]) for p,v in sorted(NN.items(),key=lambda z:-len(z[1]))[:8]]); print('named stat rows like',sorted({n for _,n in S if any(z in n for z in ('merritt','okonkwo','virgil','skattebo','cam ward','yurosek','slayton'))}))
Y=[x for x in U if x['mk']=='RY']; print('RY under by third',[ (round(sum(z['r'] for z in q)/len(q),3),len(q)) for q in ([x for x in Y if x['W']<=5],[x for x in Y if 6<=x['W']<=10],[x for x in Y if x['W']>10])])
print('players',len({x['p'] for x in U}))