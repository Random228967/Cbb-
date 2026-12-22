# PAPER TEST (Dec 22 2026, user request): own women's college basketball model vs DraftKings spreads (ESPN, free, 0 credits). Never bets, never alerts.
# Model: margin ratings frozen in ncaaw_model.json params (tuned on 2023-25 only; research/ncaaw/). fair = r_home - r_away + 3 (0 if neutral).
# Logs for each game: first line seen + time, every change, the line at the first pass from 7:30 AM ET on game day (what the user can really bet), close, result.
# PRE-REGISTERED READ at 100 graded games with a 7:30 AM edge >= 3 (primary = the 7:30 line): PASS = > 52.4% wins at that line AND average move toward us > 0 with its 90% interval above 0.
# FAIL if the average move is <= 0 at 50. Secondary, reported only: favorites only, first line seen. No rule changes before the read.
import json, math, datetime as dt, urllib.request, time, sys
from concurrent.futures import ThreadPoolExecutor
F = 'ncaaw_model.json'; D = json.load(open(F)); before = json.dumps(D, sort_keys=True)
k0, k1, carry, cap, hca = D['params']; R, n, GM = D['R'], D['n'], D['games']
from zoneinfo import ZoneInfo
now = dt.datetime.now(dt.timezone.utc); et = now.astimezone(ZoneInfo('America/New_York')); iso = now.strftime('%Y-%m-%dT%H:%MZ')
def J(u):
    for a in range(3):
        try:
            with urllib.request.urlopen(urllib.request.Request(u, headers={'User-Agent': 'Mozilla/5.0'}), timeout=20) as r: return json.load(r)
        except Exception as e:
            if getattr(e, 'code', 0) == 404: return None
            time.sleep(1)
    return None
def board(d):
    j = J(f'https://site.api.espn.com/apis/site/v2/sports/basketball/womens-college-basketball/scoreboard?dates={d}&groups=50&limit=500'); o = []
    if j is None: return None
    for e in j.get('events', []):
        c = e['competitions'][0]; s = {x['homeAway']: x for x in c['competitors']}
        if len(s) < 2: continue
        h, a = s['home'], s['away']; nm = lambda x: x['team'].get('location') or x['team']['displayName']
        o.append(dict(id=e['id'], t=e['date'], st=c['status']['type']['state'], done=bool(c['status']['type'].get('completed')), h=h['team']['id'], a=a['team']['id'], hn=nm(h), an=nm(a), hs=int(h.get('score') or 0), as_=int(a.get('score') or 0), nu=bool(c.get('neutralSite'))))
    return o
fair = lambda g: R.get(g['h'], 0) - R.get(g['a'], 0) + (0 if g['nu'] else hca)
day = lambda d: d.strftime('%Y%m%d')
# 1) results: rate each finished day once (from 5 AM ET the next day), grade logged games
d = dt.datetime.strptime(D['through'], '%Y%m%d').date() + dt.timedelta(days=1); last = (et - dt.timedelta(days=1 if et.hour >= 5 else 2)).date()
while d <= last:
    B = board(day(d))
    if B is None: print('scoreboard failed', d); break
    up = []
    for g in B:
        if not g['done'] or (g['hs'] == 0 and g['as_'] == 0): continue
        m = g['hs'] - g['as_']; e = cap * math.tanh((m - fair(g)) / cap)
        for t, s in ((g['h'], 1), (g['a'], -1)): up.append((t, s * (k1 + (k0 - k1) * math.exp(-n.get(t, 0) / 6)) * e))
        x = GM.get(g['id'])
        if x: x['score'] = [g['hs'], g['as_']]
    for t, v in up: R[t] = round(R.get(t, 0) + v, 3); n[t] = n.get(t, 0) + 1
    D['through'] = day(d); d += dt.timedelta(days=1)
# 2) lines for today + the next 2 days
num = lambda x: None if x in (None, '') else (0.0 if str(x).upper() in ('EVEN', 'PK') else float(str(x).replace('+', '')))
def odds(g):
    j = J(f"https://sports.core.api.espn.com/v2/sports/basketball/leagues/womens-college-basketball/events/{g['id']}/competitions/{g['id']}/odds?limit=20")
    for x in (j or {}).get('items', []):
        if 'draftkings' not in (x.get('provider', {}).get('name', '')).lower().replace(' ', '') or 'live' in x['provider']['name'].lower(): continue
        H, A = x.get('homeTeamOdds') or {}, x.get('awayTeamOdds') or {}; ps = lambda k: ((H.get(k) or {}).get('pointSpread') or {}).get('american')
        try: cur = num(ps('current')); cur = num(x.get('spread')) if cur is None else cur; op = num(ps('open'))
        except ValueError: return None
        if cur is None: return None
        return dict(cur=cur, open=op, ho=H.get('spreadOdds'), ao=A.get('spreadOdds'))
    return None
UP = []
for k in range(3):
    for g in board(day((et + dt.timedelta(days=k)).date())) or []:
        if g['st'] == 'pre' and dt.datetime.fromisoformat(g['t'].replace('Z', '+00:00')) > now: UP.append(g)
with ThreadPoolExecutor(8) as ex: OD = list(ex.map(odds, UP))
for g, o in zip(UP, OD):
    if not o: continue
    x = GM.get(g['id'])
    if not x: x = GM[g['id']] = dict(t=g['t'], h=g['hn'], a=g['an'], neutral=g['nu'], fair=round(-fair(g), 1), seen=iso, open=o['open'], first=o['cur'], hist=[])
    x['t'] = g['t']
    if 'am' not in x: x['fair'] = round(-fair(g), 1)      # home spread by our model; frozen at the morning snapshot
    if not x['hist'] or x['hist'][-1][1:] != [o['cur'], o['ho'], o['ao']]: x['hist'].append([iso, o['cur'], o['ho'], o['ao']])
    x['last'] = o['cur']
    tip = dt.datetime.fromisoformat(g['t'].replace('Z', '+00:00')).astimezone(et.tzinfo)
    if 'am' not in x and tip.date() == et.date() and et.hour * 60 + et.minute >= 450: x['am'] = [iso, o['cur'], o['ho'], o['ao']]
# 3) record
def rec(key):
    w = l = 0; mv = []
    for x in GM.values():
        L = x['am'][1] if key == 'am' and 'am' in x else x['first'] if key == 'first' else None
        if L is None or 'score' not in x or abs(L - x['fair']) < 3: continue
        if key == 'am' and int(x['am'][0][11:13]) * 60 + int(x['am'][0][14:16]) > 900: continue   # first morning pass came after ~10 AM ET: not the number he can bet
        s = 1 if x['fair'] < L else -1; c = s * (x['score'][0] - x['score'][1] + L); w += c > 0; l += c < 0; mv.append(s * (L - x['last']))
    return dict(w=w, l=l, n=len(mv), move=round(sum(mv) / len(mv), 2) if mv else None)
D['record'] = {'morning': rec('am'), 'first': rec('first')}
if json.dumps(D, sort_keys=True) != before: D['updated_at'] = iso; json.dump(D, open(F, 'w'), separators=(',', ':'))
print('through', D['through'], '| upcoming', len(UP), 'with DK line', sum(o is not None for o in OD), '| record', D['record'])
for i, x in sorted(((i, x) for i, x in GM.items() if x['t'] > iso), key=lambda z: z[1]['t']):
    e = x['last'] - x['fair']; print(f"PICK {x['t']} {x['a']} @ {x['h']} | home line open {x['open']} now {x['last']} ours {x['fair']} | {'home ' if e > 0 else 'away '}{abs(e):.1f}")
