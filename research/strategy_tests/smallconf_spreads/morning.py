import sys,json,glob,pickle,collections,datetime as dt; sys.path.insert(0,'/tmp/bt'); src=open('/tmp/bt/score.py').read().split("T=[p for p in P if p['s']>=2026]")[0]; exec(src)
from nmod import nm

import difflib
from zoneinfo import ZoneInfo
NY=ZoneInfo('America/New_York'); ix=collections.defaultdict(list)
for p in P: ix[p['day']].append(p)
sim=lambda a,b:difflib.SequenceMatcher(None,nm(a),nm(b)).ratio(); seen={}; days=set(); hrs=collections.Counter()
for f in sorted(glob.glob('/tmp/oddsdata/oddsapi_hist/basketball_ncaab/*.json')):
    d=json.load(open(f)); 
    for sn in d['snaps']:
        at=dt.datetime.fromisoformat(sn['at'].replace('Z','+00:00')).astimezone(NY)
        if at.hour<8: continue
        for g in sn['data']:
            t=dt.datetime.fromisoformat(g['commence_time'].replace('Z','+00:00')).astimezone(NY)
            if t.date()!=at.date() or at>=t: continue
            c=[(min(sim(p['h'],g['home_team']),sim(p['a'],g['away_team'])),p) for p in ix.get(t.strftime('%Y%m%d'),[])]
            if not c: continue
            q,p=max(c,key=lambda z:z[0])
            if q<.75 or p['id'] in seen: continue
            for b in g['bookmakers']:
                if b['key']!='draftkings': continue
                for m in b['markets']:
                    if m['key']!='spreads': continue
                    o={x['name']:x for x in m['outcomes']}; h,a=o.get(g['home_team']),o.get(g['away_team'])
                    if h and a: seen[p['id']]=dict(p,so=(h['point'],h['price'],a['price'])); days.add(p['day']); hrs[at.hour]+=1
print('games with a saved DK morning spread',len(seen),'days',len(days),dict(hrs)); show('morning DK spreads 3+',bets(list(seen.values()),3,'s')); show('morning DK spreads 2+ (reference)',bets(list(seen.values()),2,'s'))
