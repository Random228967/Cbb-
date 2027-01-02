# PAPER TEST (Dec 22 2026, user: "add your own bump"): when a team's regular is newly out, FantasyPros has tended to give role players too little.
# Writes nba_bump.json. Dec 22 (user-approved, same day): auto/fp_tab.mjs applies the bump to LIVE props for players listed in D['today'], at HALF stake.
# 0 Odds API credits (ESPN is free).
# FROZEN before any graded game. Bump fitted on Jan-Apr 2026 saved projections: minutes +1.06, pts +0.75, reb +0.18, ast +0.23, threes +0.01.
# Offline check on Oct 20-Dec 20 2026: squared error slightly better, average miss slightly WORSE for stats. Not proven.
# Regular = averaged 28+ min (last 8 games played), played the team's last game, now listed Out. Role player = averaged 10-28.
# Read at 200 graded rows: keep only if the bumped number's average miss AND side record both beat FantasyPros alone.
import json, math, re, unicodedata, datetime as dt, urllib.request, time
F = 'nba_bump.json'; API = 'https://site.api.espn.com/apis/site/v2/sports/basketball/nba'
BUMP = {'player_points': ('PTS', .75, 2.2), 'player_rebounds': ('REB', .18, 1.3), 'player_assists': ('AST', .23, 1.4), 'player_threes': ('3PT', .01, 1.3)}; MIN_BUMP = 1.06
now = dt.datetime.now(dt.timezone.utc); iso = now.strftime('%Y-%m-%dT%H:%MZ')
when = lambda t: dt.datetime.fromisoformat(t.replace('Z', '+00:00'))
def J(u):
    for _ in range(3):
        try:
            with urllib.request.urlopen(urllib.request.Request(u, headers={'User-Agent': 'Mozilla/5.0'}), timeout=20) as r: return json.load(r)
        except Exception: time.sleep(1)
    return None
def cn(s):
    s = unicodedata.normalize('NFD', s or '').encode('ascii', 'ignore').decode().lower()
    return ' '.join(re.sub(r'\b(jr|sr|ii|iii|iv)\b', '', re.sub(r'[^a-z ]', '', s)).split())
try: D = json.load(open(F))
except Exception: D = dict(rows={})
TEAMS = {cn(t['team']['displayName']).split()[-1]: t['team']['id'] for s in (J(API + '/teams') or {}).get('sports', []) for l in s['leagues'] for t in l['teams']}
SCH, BOX = {}, {}
def games(tid):
    if tid not in SCH:
        ev = (J(f'{API}/teams/{tid}/schedule') or {}).get('events', [])
        SCH[tid] = sorted((e['date'], e['id']) for e in ev if (((e.get('competitions') or [{}])[0].get('status') or {}).get('type') or {}).get('completed'))
    return SCH[tid]
def box(eid):   # team id -> {player: {MIN, PTS, REB, AST, 3PT}}
    if eid not in BOX:
        o = {}
        for t in (((J(f'{API}/summary?event={eid}') or {}).get('boxscore')) or {}).get('players') or []:
            P = o.setdefault(str(t['team']['id']), {})
            for st in t.get('statistics') or []:
                lab = st.get('names') or st.get('labels') or []; lab = [str(x).upper() for x in lab]
                for a in st.get('athletes') or []:
                    v = dict(zip(lab, a.get('stats') or []))
                    def num(k):
                        try: return float(str(v.get(k, 0)).split('-')[0])
                        except ValueError: return 0.
                    P[cn(a['athlete']['displayName'])] = {k: num(k) for k in ('MIN', 'PTS', 'REB', 'AST', '3PT')}
        BOX[eid] = o
    return BOX[eid]
# 1) grade
for x in D['rows'].values():
    if 'actual' in x or x.get('dnp') or now - when(x['t']) < dt.timedelta(hours=3): continue
    ev = [e for e in games(x['tid']) if abs((when(e[0]) - when(x['t'])).total_seconds()) < 4 * 3600]
    if not ev: continue
    p = box(ev[0][1]).get(x['tid'], {})
    if not p: continue
    q = p.get(x['pn'])
    if not q or not q['MIN']: x['dnp'] = True; continue
    x['actual'], x['actual_min'] = q[BUMP[x['mk']][0]], q['MIN']
# 2) bump today's rows
inj = J(API + '/injuries'); OUT = {}
for t in (inj or {}).get('injuries', []):
    for e in t.get('injuries', []):
        if str(e.get('status', '')).lower() == 'out': OUT.setdefault(cn(t['displayName']).split()[-1], []).append(cn((e.get('athlete') or {}).get('displayName')))
LAST3 = {}   # Jan 1 2027: average minutes of each player's last 3 games played, for the minutes paper test (auto/minutes_test.mjs)
def recent(tid):
    ev = games(tid)[-12:]; H = {}
    for _, eid in ev:
        for n, q in box(eid).get(tid, {}).items():
            if q['MIN'] > 0: H.setdefault(n, []).append((eid, q['MIN']))
    avg = {n: sum(m for _, m in v[-8:]) / len(v[-8:]) for n, v in H.items() if len(v) >= 4}
    LAST3[tid] = {n: round(sum(m for _, m in v[-3:]) / 3, 1) for n, v in H.items() if len(v) >= 3}
    return avg, {n for n, v in H.items() if ev and v[-1][0] == ev[-1][1]}
def Phi(z): return 0.5 * (1 + math.erf(z / math.sqrt(2)))
def prob(mu, line, side, k):
    sd = math.sqrt(k * max(mu, .3) + (.15 * mu) ** 2)
    over = 1 - Phi((line + (0.5 if line == int(line) else 0) - mu) / sd); under = Phi((line - (0.5 if line == int(line) else 0) - mu) / sd)
    return over if side == 'Over' else under
dec = lambda o: 1 + (o / 100 if o > 0 else 100 / -o)
try: rows = json.load(open('fp_today.json')).get('rows', [])
except Exception: rows = []
INFO, added, seen = {}, 0, set()
from zoneinfo import ZoneInfo
et_day = now.astimezone(ZoneInfo('America/New_York')).strftime('%Y%m%d'); TODAY = {}
for e in (J(f'{API}/scoreboard?dates={et_day}') or {}).get('events', []):
    for c in e['competitions'][0]['competitors']:
        tid = str(c['team']['id']); nick = cn(c['team']['displayName']).split()[-1]
        if tid not in INFO: INFO[tid] = recent(tid)
        avg, last = INFO[tid]
        missing = [n for n in OUT.get(nick, []) if avg.get(n, 0) >= 28 and n in last]
        if missing:
            for n, a in avg.items():
                if 10 <= a < 28 and n not in OUT.get(nick, []): TODAY[n] = missing
nk = {tid: n for n, tid in TEAMS.items()}
D['today'] = dict(at=iso, players=TODAY, avg={nk[t]: {n: round(a, 1) for n, a in v[0].items()} for t, v in INFO.items() if t in nk and v[0]}, last3={nk[t]: v for t, v in LAST3.items() if t in nk and v})   # Dec 25: usual minutes (last 8 games) for the prop injury hold (auto/prop_injury.mjs)
for r in rows:
    if r.get('sport') != 'NBA' or r.get('mk') not in BUMP or when(r['commence_time']) <= now: continue
    name = cn(r['player'])
    for tn in r['game'].split(' @ '):
        nick = cn(tn).split()[-1]; tid = TEAMS.get(nick)
        if not tid: continue
        if tid not in INFO: INFO[tid] = recent(tid)
        avg, last = INFO[tid]
        if name not in avg: continue
        missing = [n for n in OUT.get(nick, []) if avg.get(n, 0) >= 28 and n in last]
        if not missing or not 10 <= avg[name] < 28 or name in OUT.get(nick, []): continue
        key = f"{r['event_id']}|{name}|{r['mk']}"
        if key in seen: continue
        seen.add(key); _, b, k = BUMP[r['mk']]; base = r.get('proj_fp', r['proj']); adj = round(base + b, 2); side = 'Over' if adj > r['line'] else 'Under'
        price = (r.get('mine') or r.get('best') or {}).get('price') if side == r['side'] else None
        D['rows'][key] = dict(t=r['commence_time'], at=iso, tid=tid, pn=name, player=r['player'], mk=r['mk'], line=r['line'], proj=base, adj=adj,
                              min=r.get('minutes_fp', r.get('minutes')), adj_min=round((r.get('minutes_fp', r.get('minutes')) or 0) + MIN_BUMP, 1), missing=missing,
                              base_side='Over' if base > r['line'] else 'Under', adj_side=side, side=r['side'], p=round(prob(base, r['line'], r['side'], k), 3), p_adj=round(prob(adj, r['line'], r['side'], k), 3))
        added += 1
g = [x for x in D['rows'].values() if 'actual' in x]
def side_rec(s): return [sum((x['actual'] - x['line']) * (1 if x[s] == 'Over' else -1) > 0 for x in g), sum((x['actual'] - x['line']) * (1 if x[s] == 'Over' else -1) < 0 for x in g)]
D['record'] = dict(graded=len(g), miss_fp=round(sum(abs(x['actual'] - x['proj']) for x in g) / len(g), 3) if g else None,
                   miss_adj=round(sum(abs(x['actual'] - x['adj']) for x in g) / len(g), 3) if g else None, side_fp=side_rec('base_side'), side_adj=side_rec('adj_side'))
D['updated_at'] = iso; json.dump(D, open(F, 'w'), separators=(',', ':'))
print('teams', len(TEAMS), '| injury feed', bool(inj), '| teams checked', len(INFO), 'with history', sum(bool(a) for a, _ in INFO.values()), '| rows bumped now', added, '| live players', len(TODAY), '| record', D['record'])
for x in list(D['rows'].values())[-added:] if added else []: print(x['player'], x['mk'], x['line'], x['proj'], '->', x['adj'], 'out:', x['missing'])
