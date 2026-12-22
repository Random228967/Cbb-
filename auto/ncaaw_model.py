# PAPER TEST (Dec 22 2026, user request): own women's college basketball model vs DraftKings + FanDuel spreads. Never bets, never alerts. 0 Odds API credits.
# Sources (free): ESPN scores, DraftKings line, box-score minutes; Action Network (FanDuel, and DraftKings for games ESPN has no line for); Google News headlines.
# Model: margin ratings, params frozen (tuned on 2023-25 only; research/ncaaw/). fair = r_home - r_away + 3 (0 if neutral). Injuries/news are FLAGS, they do not move our number (untested).
# PRE-REGISTERED (before any graded game; FanDuel added the same day): PRIMARY = games with a line on ESPN, our side at the best DraftKings/FanDuel number at the first pass from 7:30 AM ET on game day
# (must be before 10 AM), when that number is >= 3 points better than ours. Read at 100 graded: PASS = > 52.4% wins AND average move toward us (same book, pick -> last pre-tip) > 0 with its 90% interval above 0.
# FAIL if the average move is <= 0 at 50. Secondary, reported only: favorites only; all lined games; picks where a regular on our side was missing vs not. No rule changes before the read.
import json, math, datetime as dt, urllib.request, time, sys
from concurrent.futures import ThreadPoolExecutor
F = 'ncaaw_model.json'; D = json.load(open(F))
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
        o.append(dict(id=e['id'], t=e['date'], st=c['status']['type']['state'], done=bool(c['status']['type'].get('completed')), h=h['team']['id'], a=a['team']['id'], hn=nm(h), an=nm(a), hd=h['team'].get('displayName') or '', ad=a['team'].get('displayName') or '', hs=int(h.get('score') or 0), as_=int(a.get('score') or 0), nu=bool(c.get('neutralSite'))))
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
import re, urllib.parse, os, unicodedata
import xml.etree.ElementTree as ET
num = lambda x: None if x in (None, '') else (0.0 if str(x).upper() in ('EVEN', 'PK') else float(str(x).replace('+', '')))
when = lambda t: dt.datetime.fromisoformat(t.replace('Z', '+00:00'))
def odds(g):
    j = J(f"https://sports.core.api.espn.com/v2/sports/basketball/leagues/womens-college-basketball/events/{g['id']}/competitions/{g['id']}/odds?limit=20")
    for x in (j or {}).get('items', []):
        if 'draftkings' not in (x.get('provider', {}).get('name', '')).lower().replace(' ', '') or 'live' in x['provider']['name'].lower(): continue
        H, A = x.get('homeTeamOdds') or {}, x.get('awayTeamOdds') or {}; ps = lambda k: ((H.get(k) or {}).get('pointSpread') or {}).get('american')
        try: cur = num(ps('current')); cur = num(x.get('spread')) if cur is None else cur; op = num(ps('open'))
        except ValueError: return None
        return None if cur is None else dict(cur=cur, open=op, ho=H.get('spreadOdds'), ao=A.get('spreadOdds'))
    return None
def toks(x):
    x = unicodedata.normalize('NFD', x or '').encode('ascii', 'ignore').decode().lower().replace('&', ' and ').replace("'", '')
    x = re.sub(r'\(w\)|\blady\b|\buniversity\b', ' ', x); x = re.sub(r'\b(state|saint)\b', 'st', x); return set(re.sub(r'[^a-z0-9 ]', ' ', x).split())
sim = lambda a, b: len(a & b) / max(1, len(a | b))
AN = {68: 'draftkings', 1968: 'fanduel', 69: 'fanduel'}
def action():
    out = []
    for k in range(3):
        d = day((et + dt.timedelta(days=k)).date())
        for g in (J(f'https://api.actionnetwork.com/web/v2/scoreboard/ncaaw?period=game&bookIds=68,1968,69&date={d}') or {}).get('games', []):
            T = {t['id']: t for t in g.get('teams', [])}; h, a = T.get(g.get('home_team_id')), T.get(g.get('away_team_id')); L = {}
            if not h or not a or g.get('status') not in (None, 'scheduled'): continue
            for b in (68, 69, 1968):
                sp = (((g.get('markets') or {}).get(str(b)) or {}).get('event') or {}).get('spread') or []; S = {x['side']: x for x in sp if not x.get('is_live') and not x.get('is_alt_market') and x.get('value') is not None}
                if 'home' in S and 'away' in S and abs(S['home']['value'] + S['away']['value']) < .01: L[AN[b]] = (float(S['home']['value']), S['home'].get('odds'), S['away'].get('odds'))
            if L: out.append((when(g['start_time']), toks(h.get('full_name')), toks(a.get('full_name')), L))
    return out
UP = []
for k in range(3):
    for g in board(day((et + dt.timedelta(days=k)).date())) or []:
        if g['st'] == 'pre' and when(g['t']) > now: UP.append(g)
with ThreadPoolExecutor(8) as ex: OD = list(ex.map(odds, UP))
ANL = action(); used = 0; LINED = []
for g, o in zip(UP, OD):
    L = {}; ht, at = toks(g['hd']), toks(g['ad']); best = (0, None, False)
    for t, h, a, l in ANL:
        if abs((t - when(g['t'])).total_seconds()) > 3 * 3600: continue
        for sw in (False, True):
            x, y = (sim(ht, h), sim(at, a)) if not sw else (sim(ht, a), sim(at, h))
            if min(x, y) >= .5 and x + y > best[0]: best = (x + y, l, sw)
    if best[1]:
        used += 1
        for b, (v, ho, ao) in best[1].items(): L[b] = [v, ho, ao] if not best[2] else [-v, ao, ho]
    if o: L['draftkings'] = [o['cur'], o['ho'], o['ao']]
    if not L: continue
    LINED.append(g); x = GM.get(g['id'])
    if not x: x = GM[g['id']] = dict(t=g['t'], h=g['hn'], a=g['an'], neutral=g['nu'], fair=0, seen=iso)
    if 'bk' not in x:   # first version stored DraftKings only
        x['bk'] = {}
        if x.get('hist'): x['bk']['draftkings'] = dict(first=x['first'], cur=x['last'], hist=x['hist'], **({'am': x['am']} if 'am' in x else {}))
        for k in ('hist', 'last', 'first', 'am'): x.pop(k, None)
    x.update(t=g['t'], hid=g['h'], aid=g['a'], espn=bool(x.get('espn') or o)); tip = when(g['t']).astimezone(et.tzinfo)
    if o and o['open'] is not None: x['open'] = o['open']
    if not x.get('pickt'): x['fair'] = round(-fair(g), 1)      # home spread by our model; frozen at the morning pass
    for b, v in L.items():
        y = x['bk'].setdefault(b, dict(first=v[0], hist=[]))
        if not y['hist'] or y['hist'][-1][1:] != v: y['hist'].append([iso] + v)
        y['cur'] = v[0]
# 3) regulars who stopped playing (box-score minutes) + headlines
SITE = 'https://site.api.espn.com/apis/site/v2/sports/basketball/womens-college-basketball'
LU, NW = D.setdefault('lu', {}), D.setdefault('news', {})
def lineup(tid):
    j = J(f'{SITE}/teams/{tid}/schedule'); ev = [(e['date'], e['id']) for e in (j or {}).get('events', []) if (((e.get('competitions') or [{}])[0].get('status') or {}).get('type') or {}).get('completed')]
    ev = sorted(ev)[-6:]
    if not ev or (LU.get(tid) or {}).get('ev') == ev[-1][1]: return tid, LU.get(tid)
    seq = []
    for _, eid in ev:
        got = {}
        for t in (((J(f'{SITE}/summary?event={eid}') or {}).get('boxscore')) or {}).get('players') or []:
            if str((t.get('team') or {}).get('id')) != tid: continue
            for st in t.get('statistics') or []:
                lab = [str(q).upper() for q in st.get('labels') or []]; k = lab.index('MIN') if 'MIN' in lab else 0
                for a in st.get('athletes') or []:
                    v = a.get('stats') or []
                    try: got[(a.get('athlete') or {}).get('displayName')] = float(v[k])
                    except (IndexError, ValueError): got[(a.get('athlete') or {}).get('displayName')] = 0.
        if sum(got.values()) > 150: seq.append(got)
    miss = []
    if len(seq) >= 3:
        for nme in {q for s in seq for q in s if q}:
            pl = [s[nme] for s in seq if s.get(nme, 0) > 0]; avg = sum(pl) / len(pl) if pl else 0; out = 0
            for s in reversed(seq):
                if s.get(nme, 0) > 0: break
                out += 1
            if avg >= 20 and len(pl) >= 2 and out: miss.append([nme, round(avg, 1), out])
    return tid, dict(ev=ev[-1][1], games=len(seq), miss=sorted(miss, key=lambda q: -q[1]))
SOON = [g for g in LINED if when(g['t']) - now < dt.timedelta(hours=36)]
IDS = sorted({t for g in SOON for t in (g['h'], g['a'])}); NAME = {g[k]: g[n_] for g in SOON for k, n_ in (('h', 'hn'), ('a', 'an'))}
with ThreadPoolExecutor(5) as ex:
    for tid, r in ex.map(lineup, IDS):
        if r: LU[tid] = r
WORDS = re.compile(r"\b(injur\w*|out for|sidelined|suspend\w*|suspension|dismiss\w*|ruled out|surgery|ineligible|illness|torn|acl|knee|ankle|questionable|doubtful|return(s|ed)? (from|to))\b", re.I)
NOT = re.compile(r"\b(men's|mens|football|baseball|softball|volleyball|soccer|lacrosse|wrestling|nfl|wnba)\b", re.I); bad = 0
raw_miss = lambda t: bool((LU.get(t) or {}).get('miss'))
for tid in sorted(IDS, key=lambda t: not raw_miss(t))[:30]:
    if bad >= 2: break
    c = NW.get(tid)
    if c and (now - when(c['at'])).total_seconds() < 4 * 3600: continue
    q = urllib.parse.quote(f'"{NAME[tid]}" women\'s basketball (injury OR out OR return) when:6d')
    try:
        with urllib.request.urlopen(urllib.request.Request('https://news.google.com/rss/search?hl=en-US&gl=US&ceid=US:en&q=' + q, headers={'User-Agent': 'Mozilla/5.0'}), timeout=15) as r: X = ET.fromstring(r.read())
    except Exception as e: bad += 1; time.sleep(3); continue
    it = []; key = NAME[tid].lower()
    for i in X.iter('item'):
        t, u = i.findtext('title') or '', i.findtext('link') or ''
        if key in t.lower() and WORDS.search(t) and not NOT.search(re.sub(r"women.?s", '', t, flags=re.I)) and u.startswith('https://news.google.com/'): it.append([t[:150], u, (i.findtext('pubDate') or '')[5:16]])
    NW[tid] = dict(at=iso, items=it[:3]); time.sleep(1.2)
for t in list(NW):
    if (now - when(NW[t]['at'])).days > 5: del NW[t]
# 4) our side at the best number; freeze the morning pick
def best(x):
    o = None
    for b, y in x['bk'].items():
        v = y['hist'][-1]
        for s, line, pr in ((1, v[1], v[2]), (-1, -v[1], v[3])):      # line = points our side gets
            e = v[1] - x['fair'] if s == 1 else x['fair'] - v[1]
            if o is None or e > o['e']: o = dict(s=s, line=line, price=pr, b=b, e=round(e, 1))
    return o
for g in LINED:
    x = GM[g['id']]; tip = when(g['t']).astimezone(et.tzinfo); m = lambda t: sum(q[1] for q in (LU.get(t) or {}).get('miss', []) if q[2] <= 3)
    if not x.get('pickt') and tip.date() == et.date() and et.hour * 60 + et.minute >= 450: x['pickt'] = iso; x['ontime'] = et.hour < 10; x['pick'] = best(x); x['mh'], x['ma'] = m(g['h']), m(g['a'])
# 5) record
def rec(f):
    w = l = 0; mv = []
    for x in GM.values():
        p = x.get('pick')
        if not p or 'score' not in x or p['e'] < 3 or not x.get('ontime') or not f(x, p): continue
        c = p['s'] * (x['score'][0] - x['score'][1]) + p['line']; w += c > 0; l += c < 0; mv.append(p['line'] - p['s'] * x['bk'][p['b']]['cur'])
    return dict(w=w, l=l, n=len(mv), move=round(sum(mv) / len(mv), 2) if mv else None)
short = lambda x, p: (x['ma'] if p['s'] == -1 else x['mh']) > 0
D['record'] = dict(main=rec(lambda x, p: x.get('espn')), fav=rec(lambda x, p: x.get('espn') and p['line'] < 0), all=rec(lambda x, p: True), short=rec(short), full=rec(lambda x, p: not short(x, p)))
try: NOTES = json.load(open('ncaaw_notes.json'))
except Exception: NOTES = {}
def card(i, x):
    p = x.get('pick') if 'score' in x else best(x); side = lambda t: dict(miss=(LU.get(t) or {}).get('miss', []), news=(NW.get(t) or {}).get('items', []))
    o = dict(id=i, t=x['t'], h=x['h'], a=x['a'], nu=x['neutral'], fair=x['fair'], open=x.get('open'), bk={b: dict(first=y['first'], cur=y['cur'], ho=y['hist'][-1][2], ao=y['hist'][-1][3]) for b, y in x['bk'].items()}, pick=p if p and p['e'] >= 3 else None)
    if 'score' in x: o['score'] = x['score']; o['cur'] = x['bk'][p['b']]['cur'] if p else None
    else: o.update(hi=side(x['hid']), ai=side(x['aid']), note=NOTES.get(i))
    return o
up = [card(i, x) for i, x in GM.items() if x.get('bk') and x['t'] > iso]; done = [card(i, x) for i, x in GM.items() if 'score' in x and (x.get('pick') or {}).get('e', 0) >= 3]
out = dict(updated_at=iso, record=D['record'], up=sorted(up, key=lambda c: c['t']), done=sorted(done, key=lambda c: c['t'], reverse=True)[:12])
for q in [i for i, x in GM.items() if x['t'] < (now - dt.timedelta(days=4)).strftime('%Y-%m-%dT%H:%MZ') and 'score' not in x]: del GM[q]
D['updated_at'] = iso; json.dump(D, open(F, 'w'), separators=(',', ':')); json.dump(out, open('ncaaw_today.json', 'w'), separators=(',', ':'))
print('through', D['through'], '| upcoming', len(UP), '| ESPN line', sum(o is not None for o in OD), '| Action games', len(ANL), 'matched', used, '| FanDuel', sum('fanduel' in GM[g['id']]['bk'] for g in LINED), '| teams checked', len(IDS), 'with a missing regular', sum(raw_miss(t) for t in IDS), '| news', sum(len(v['items']) for v in NW.values()), 'blocked', bad, '| record', D['record'])
for c in out['up']: print('PICK', c['t'], c['a'], '@', c['h'], '| ours', c['fair'], '| open', c['open'], {b: v['cur'] for b, v in c['bk'].items()}, '| pick', c['pick'], '| out', c['ai']['miss'], c['hi']['miss'], '| news', [q[0] for q in c['ai']['news'] + c['hi']['news']])
