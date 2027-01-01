# BOOKS2 (Jan 1 2027, his request): on the bets he already makes, would BetMGM, BetRivers or Caesars have paid more at that moment than the price he was shown? Free data, no credits, descriptive.
# Main lines: odds-data ticks/ (Action Network, last price at or before the alert, at most 45 minutes old, same line only). NBA props: odds-data papi_props/ snapshots (the last snapshot at or before the pick, same line). Women's games are not in either source.
import json,gzip,glob,re,collections,datetime as dt,numpy as np
ts=lambda s:dt.datetime.fromisoformat(s.replace('Z','+00:00')).timestamp(); dec=lambda o:1+o/100 if o>0 else 1+100/-o
X=['betmgm','bet_rivers_co','caesars']; NM=dict(betmgm='BetMGM',bet_rivers_co='BetRivers',betrivers='BetRivers',caesars='Caesars')
R=collections.defaultdict(list)   # (type, book) -> price ratio - 1, or None when the same line was not there
E=[p for p in json.load(open('ev_ledger.json'))['picks'] if p.get('bet') and p.get('avail')]
for f in('night_ledger.json','morning_ledger.json','early_ledger.json'):
    for p in json.load(open(f)).get('picks',[]):
        if p.get('bet'): E.append(dict(p,mk='t',league='NCAAB',alerted_at=p.get('alerted_at') or p['logged_at']))
key=lambda h,a:(re.sub('[^a-z]','',h.lower()),re.sub('[^a-z]','',a.lower()))
need=collections.defaultdict(list)
for p in E:
    t=ts(p.get('alerted_at') or p['logged_at']); need[dt.datetime.fromtimestamp(t,dt.timezone.utc).strftime('%Y/%m/%d')].append((t,p))
for day,P in need.items():
    G={};H=collections.defaultdict(list)
    for f in sorted(glob.glob('/tmp/od/ticks/'+day+'/*')):
        K={}
        for l in gzip.open(f,'rt'):
            if not l.strip(): continue
            x=json.loads(l)
            if x.get('m')=='sbr': K[x['g']]=key(x['home'],x['away'])
            elif x.get('s')=='sbr' and x.get('b') in X and x['g'] in K: H[K[x['g']],x['b'],x['k']].append((x['t'],x['v']))
    for t,p in P:
        k=key(p['home'],p['away']); k=next((q for q in {a[0] for a in H} if q[0][:9]==k[0][:9] and q[1][:9]==k[1][:9]),None); ty=dict(t='totals',s='spreads',m='moneylines')[p['mk']]
        if not k: continue
        for b in X:
            L=[v for u,v in sorted(H.get((k,b,p['mk']),[]),key=lambda z:z[0]) if t-2700<=u<=t+60]; r=None
            if L:
                v=L[-1]; i=p['side'] in('away','under')
                if p['mk']=='m': r=dec(v[i])/dec(p['price'])-1
                else:
                    ln=p['line'] if p['mk']=='t' or p['side']=='home' else -p['line']
                    if abs(v[0]-ln)<.01: r=dec(v[1+i])/dec(p['price'])-1
                    else: better=(v[0]<ln if p['side']=='over' else v[0]>ln) if p['mk']=='t' else (v[0]>ln)==(p['side']=='home'); r='better line' if better else 'worse line'
            R[f"{p['league']} {ty}",NM[b]].append(r)
MK=dict(player_points='P',player_rebounds='R',player_assists='A',player_threes='T'); C=json.load(open('/tmp/od/papi_props/catalog.json'))['names']; fold=lambda s:re.sub('[^a-z]','',' '.join(reversed([x.strip() for x in s.split(',')])).lower()) if ',' in s else re.sub('[^a-z]','',s.lower())
ID=collections.defaultdict(list)
for k,v in C.items(): ID[fold(str(v))].append(k)
Gm=collections.defaultdict(list)
for f in glob.glob('/tmp/od/papi_props/2026-12-*.json.gz')+glob.glob('/tmp/od/papi_props/2027-*.json.gz'): Gm[f.split('/')[-1][:10]].append(f)
ch=json.load(open('bet_checks.json')); placed={k for k,v in (ch.get('checks',ch) if isinstance(ch,dict) else {}).items() if isinstance(v,dict) and v.get('placed')}
cache={}
for p in json.load(open('fp_ledger.json'))['picks']:
    if p.get('mk') not in MK or not p.get('mine') or not p['mine'].get('price'): continue
    tip=ts(p['commence_time']); d=dt.datetime.fromtimestamp(tip-5*3600,dt.timezone.utc).strftime('%Y-%m-%d'); t=ts(p['logged_at'])
    for f in Gm.get(d,[]):
        g=cache.get(f) or cache.setdefault(f,json.load(gzip.open(f)))
        for i in ID.get(fold(p['player']),[]):
            q=[g['rows'].get(f"{i}|{MK[p['mk']]}|{p['line']}|{b}") for b in('betmgm','betrivers','caesars')]
            if not any(k.startswith(i+'|') for k in g['rows']): continue
            z=[j for j,h in enumerate(g['hrs']) if ts(g['tip'])-h*3600<=t+900]
            if not z: continue
            for b,v in zip(('betmgm','betrivers','caesars'),q):
                o=v and v[p['side']=='Under'][z[-1]]; R['NBA props',NM[b]].append(o/dec(p['mine']['price'])-1 if o else None)
if __name__=='__main__':
    print('type / book: bets checked | same line there | of those, pays more | average difference when betting the better of the two')
    for (ty,b),v in sorted(R.items()):
        n=[x for x in v if isinstance(x,float)]; a=np.array(n); print(f"{ty:17s} {b:10s} {len(v):4d} | {len(n):4d} | {(a>1e-6).sum() if n else 0:3d} | gain {100*np.maximum(a,0).sum()/max(1,len(v)):+.2f}% per bet | better line {v.count('better line')}, worse line {v.count('worse line')}")
