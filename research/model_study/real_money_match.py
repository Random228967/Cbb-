import sys,json,re,collections,datetime as dt,contextlib,io
sys.argv=['x','/tmp/od']; sys.path.insert(0,'research/model_study')
with contextlib.redirect_stdout(io.StringIO()):
    import real_money as R, clv_recheck as C, clv_power as CP
B=R.B; bc=json.load(open('bet_checks.json'))['checks']
et=lambda s:(dt.datetime.fromisoformat(s.replace('Z','+00:00'))-dt.timedelta(hours=5)).date().isoformat()
nm=lambda s:re.sub(r'[^a-z0-9.+-]+',' ',str(s).lower().replace('jr.','').replace('state','st')).split()
L=[]
for f in('ev_ledger','ev_pin_ledger','ev_testbooks_ledger','ev_pass_ledger'):
    for p in json.load(open(f+'.json'))['picks']: L.append((f,p))
fp=json.load(open('fp_ledger.json'))['picks']; lt=json.load(open('live_tests_ledger.json'))['picks']
MK={'player_points':'points','player_rebounds':'rebounds','player_assists':'assists','player_threes':'three'}
stop={'spread','ml','over','under','the','of','w'}
def m_game(b,p):
    if et(p['commence_time'])!=b['date']: return False
    s=str(b['selection']).lower(); ps=str(p['selection']).lower()
    n=re.search(r'([+-]?\d+\.?\d*)\s*$',ps); line=n[1] if n and p['mk']!='m' else None
    if p['mk']=='t':
        if ps.split()[0] not in s or line is None or line.lstrip('+') not in s: return False
        a=set(nm(b['matchup']))-stop; c=set(nm(p.get('matchup')))-stop; return len(a&c)>=1
    if p['mk']=='s' and (line is None or line.lstrip('+-') not in s): return False
    if p['mk']=='m' and 'ml' not in s.split(): return False
    t=set(nm(re.sub(r'[+-]?\d+\.?\d*$','',ps)))-stop; return len(t&set(nm(s)))>=1
for b in B:
    b['src']='own'; b['m']=None
    if b['type']=='Player props':
        for p in fp:
            if et(p['commence_time'])==b['date'] and p['player'].split()[-1].lower().strip('.') in b['selection'].lower() and p['player'][0].lower() in b['selection'].lower() and p['side'].lower() in b['selection'].lower() and MK.get(p['mk'],'zz') in b['selection'].lower():
                b['src']='app prop'; b['m']=p; break
    if b['m'] is None and b['type'] in('Spreads','Moneylines','Totals') and '[W]' not in b['selection']+b['matchup'] and b['sport']!='NCAAW':
        c=[(f,p) for f,p in L if m_game(b,p)]
        c.sort(key=lambda x:(not x[1].get('bet'),x[0]!='ev_ledger'))
        if c: b['m']=c[0][1]; b['src']='app alert' if c[0][1].get('bet') else 'app list (not alerted)'
S=[b for b in B if b['result'] in('W','L')]
if __name__=='__main__':
    first=min(et(p['commence_time']) for f,p in L); print('app ledgers start',first,'fp',min(et(p['commence_time']) for p in fp))
    for lbl,f in(('no boost',lambda b:not b['boost']),('with boost',lambda b:bool(b['boost']))): R.line(lbl,[b for b in S if f(b)])
    straight=[b for b in S if not b['boost'] and b['type'] in('Spreads','Moneylines','Totals','Player props')]
    print('unboosted straight bets by source'); 
    for k in('app alert','app list (not alerted)','app prop','own'): R.line('  '+k,[b for b in straight if b['src']==k])
    print('own by sport/type')
    for k,v in collections.Counter((b['sport'],b['type']) for b in straight if b['src']=='own').most_common(8): R.line('  '+' / '.join(k),[b for b in straight if b['src']=='own' and (b['sport'],b['type'])==k])
    for lbl,f in(('before Dec 10',lambda b:b['date']<'2026-12-10'),('Dec 10-15',lambda b:'2026-12-10'<=b['date']<='2026-12-15'),('Dec 16-20',lambda b:b['date']>='2026-12-16')): R.line(lbl,[b for b in S if f(b)])
    # app ticks not in export
    used={id(b['m']) for b in B if b['m']}
    def tick(p,key): return bc.get(key,{})
    miss=[]
    for f,p in L:
        if f!='ev_ledger': continue
        c=bc.get('ev|'+p['pick_id'].replace('ev_','',1),{})
        if c.get('placed_at') and id(p) not in used: miss.append(('game',p,c))
    seen=set()
    for p in fp:
        if p.get('user_placed') and id(p) not in used:
            k=(p['event_id'],p['player'],p['mk'],p['side'])
            if k in seen: continue
            seen.add(k); miss.append(('prop',p,{'placed_at':p.get('user_placed_at')}))
    print('\nTicked in app, not matched to the export:',len(miss)); c=collections.Counter(); u=collections.Counter()
    for k,p,_ in miss:
        w='after export' if et(p['commence_time'])>'2026-12-20' else 'Dec 20 or earlier'; c[(w,k,p['status'])]+=1; u[(w,k)]+=p.get('pnl') or 0
    print(c); print({k:round(v,2) for k,v in u.items()})
    for k,p,x in miss: print('  ',et(p['commence_time']),k,p.get('player',''),p.get('selection') or f"{p['side']} {p['line']} {p['mk']}",p['status'],p.get('stake_usd'))
