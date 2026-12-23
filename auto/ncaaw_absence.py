# PAPER TEST ONLY (Dec 23 2026, user yes): women's stars who sit out, and whether the news beats the line. Never bets, never alerts, 0 Odds API credits. Runs right after auto/ncaaw_model.py and uses its lines and news.
# Why: in 2023-27 box scores, the healthier side covered ESPN's close 60.5% when a star who played last game sat out (n=271, hindsight, found by looking; research/ncaaw/w3b_close.py).
# STAR = averages 15+ min and 10+ box value (points, rebounds, assists, steals, blocks, less misses and turnovers) over 3+ games this season, and played in her team's last game.
# PRE-REGISTERED (before any event): FLAG = before tip, a news story dated on or after her team's last game, or ncaaw_out.json, says she is out. Paper pick = the other side at the better DraftKings/FanDuel spread
#   at the pass that first sees the flag (10+ min before tip, one pick per game, none if stars are out on both sides). READ at 100 graded picks: PASS = > 52.4% wins AND average move to the same book's last
#   pre-tip line > 0 with its 90% range above 0. Dead at 50 if the average move is <= 0.
# ALSO LOGGED, never counted as picks: every star who really sat out (box score, after the game), whether we had flagged her, and the healthier side's result at the last line. This shows if the lead repeats and how often news reached us.
import json, re, sys, urllib.request, time, datetime as dt
from concurrent.futures import ThreadPoolExecutor
F = 'ncaaw_absence.json'; S = 'https://site.api.espn.com/apis/site/v2/sports/basketball/womens-college-basketball'
when = lambda t: dt.datetime.fromisoformat(t.replace('Z', '+00:00')); norm = lambda s: re.sub(r'[^a-z]', '', (s or '').lower())
OUT = re.compile(r"ruled out|will miss|out (for|indefinitely|with|against|sunday|monday|tuesday|wednesday|thursday|friday|saturday|tonight)|sidelined|season-ending|surgery|torn (acl|achilles)|tore her|(will|did|does) not (play|dress|travel)|won't play|not available|unavailable|suspended|dismissed", re.I)
NOT = re.compile(r"return(s|ed|ing)? (from|to|after)|back (from|in the lineup)|cleared|probable|expected to play|last season|last year|as a freshman|high school", re.I)
def J(u):
    for a in range(3):
        try:
            with urllib.request.urlopen(urllib.request.Request(u, headers={'User-Agent': 'Mozilla/5.0'}), timeout=20) as r: return json.load(r)
        except Exception as e:
            if getattr(e, 'code', 0) == 404: return None
            time.sleep(1)
    return None
def box(j):   # {team id: {name: [min, value]}}
    o = {}
    for t in ((j or {}).get('boxscore') or {}).get('players') or []:
        T = o.setdefault(str((t.get('team') or {}).get('id')), {})
        for st in t.get('statistics') or []:
            lab = [str(q).upper() for q in st.get('labels') or st.get('names') or []]
            for a in st.get('athletes') or []:
                v = dict(zip(lab, a.get('stats') or [])); n = (a.get('athlete') or {}).get('displayName')
                def f(k):
                    try: return float(v.get(k) or 0)
                    except ValueError: return 0.
                def ma(k):
                    try: x, y = str(v.get(k) or '0-0').split('-'); return float(x), float(y)
                    except ValueError: return 0., 0.
                fm, fa = ma('FG'); tm, ta = ma('FT')
                if n: T[n] = [f('MIN'), round(f('PTS') + .4 * fm - .7 * fa - .4 * (ta - tm) + .5 * f('REB') + f('STL') + .7 * f('AST') + .7 * f('BLK') - f('TO'), 1)]
    return {t: v for t, v in o.items() if sum(x[0] for x in v.values()) > 150}
def add(T, eid, date, b):   # one finished game into a team's season totals
    T['ev'].append(eid); T['last'] = date; T['played'] = sorted(n for n, v in b.items() if v[0] > 0)
    for n, v in b.items():
        if v[0] > 0: p = T['p'].setdefault(n, [0, 0., 0.]); p[0] += 1; p[1] = round(p[1] + v[0], 1); p[2] = round(p[2] + v[1], 1)
def stars(T): return {n: round(p[2] / p[0], 1) for n, p in (T or {}).get('p', {}).items() if p[0] >= 3 and p[1] / p[0] >= 15 and p[2] / p[0] >= 10 and n in T['played']}
def day_of(s, now):   # 'Dec 22' -> date (the model stores news dates without a year)
    for y in (now.year, now.year - 1):
        try: d = dt.datetime.strptime(f'{s} {y}', '%b %d %Y').date()
        except ValueError: return None
        if d <= now.date() + dt.timedelta(days=1): return d
def flags(st, last, news, manual, now):   # {star: evidence}
    o = {}; ld = (when(last) - dt.timedelta(hours=5)).date()
    for n in st:
        for q in news:
            d = day_of(q.get('at') or '', now)
            if norm(q.get('who')) == norm(n) and d and d >= ld and OUT.search(q.get('says') or '') and not NOT.search(q.get('says') or ''): o[n] = dict(src=q.get('src'), url=q.get('url'), says=(q.get('says') or '')[:220], dated=q['at']); break
        for q in manual:
            if n not in o and norm(q.get('player')) == norm(n) and str(q.get('status', '')).lower() == 'out' and when(q['seen']) >= when(last): o[n] = dict(src=q.get('src'), url=q.get('url'), says='listed out', dated=q['seen'][:10])
    return o
def best(x, s):   # best number for side s (1 = home) now
    o = None
    for b, y in x['bk'].items():
        h = y['hist'][-1]; line = s * h[1]; pr = h[2 if s == 1 else 3]
        if o is None or line > o['line']: o = dict(s=s, line=line, price=pr, b=b)
    return o
def rec(P):
    w = l = 0; mv = []
    for p in P: c = p['s'] * (p['score'][0] - p['score'][1]) + p['line']; w += c > 0; l += c < 0; mv.append(p['line'] - p['last'])
    n = len(mv); m = sum(mv) / n if n else None; se = (sum((v - m) ** 2 for v in mv) / (n - 1)) ** .5 / n ** .5 if n > 1 else None
    return dict(w=w, l=l, n=n, move=None if m is None else round(m, 2), lo=None if se is None else round(m - 1.645 * se, 2), hi=None if se is None else round(m + 1.645 * se, 2))
def main():
    M = json.load(open('ncaaw_model.json')); now = dt.datetime.now(dt.timezone.utc); iso = now.strftime('%Y-%m-%dT%H:%MZ')
    try: D = json.load(open(F))
    except Exception: D = dict(schema='ncaaw_absence_v1', note='PAPER TEST ONLY: women\'s stars sitting out vs DraftKings and FanDuel spreads. Never bets, never alerts.', teams={}, watch={}, picks=[], sat=[])
    try: manual = json.load(open('ncaaw_out.json'))['out']
    except Exception: manual = []
    GM = M['games']; up = {i: x for i, x in GM.items() if x.get('bk') and x.get('hid') and now < when(x['t']) < now + dt.timedelta(hours=36)}; ids = sorted({x[k] for x in up.values() for k in ('hid', 'aid')})
    def season(t):
        j = J(f'{S}/teams/{t}/schedule'); done = set((D['teams'].get(t) or {}).get('ev', [])); out = []
        ev = sorted((e['date'], e['id']) for e in (j or {}).get('events', []) if (((e.get('competitions') or [{}])[0].get('status') or {}).get('type') or {}).get('completed'))
        for d, i in ev:
            if i not in done: out.append((i, d, box(J(f'{S}/summary?event={i}')).get(t)))
        return t, out
    with ThreadPoolExecutor(5) as ex:
        for t, L in ex.map(season, ids):
            T = D['teams'].setdefault(t, dict(ev=[], last=None, played=[], p={}))
            for i, d, b in L:
                if b: add(T, i, d, b)
    for i, x in up.items():
        w = D['watch'].setdefault(i, dict(t=x['t'], h=x['h'], a=x['a'], hid=x['hid'], aid=x['aid'], flag={})); w['t'] = x['t']
        for k in ('hid', 'aid'):
            T = D['teams'].get(x[k]) or {}
            if not T.get('last'): continue
            w[k + '_stars'] = st = stars(T)
            for n, e in flags(st, T['last'], (M['news'].get(x[k]) or {}).get('items', []), manual, now).items(): w['flag'].setdefault(n, dict(e, team=k, seen=iso, val=st[n]))
        side = {f['team'] for f in w['flag'].values()}
        if len(side) == 1 and 'pick' not in w and when(x['t']) - now > dt.timedelta(minutes=10):
            s = -1 if side == {'hid'} else 1; w['pick'] = 1; D['picks'].append(dict(best(x, s), id=i, t=x['t'], h=x['h'], a=x['a'], at=iso, out=sorted(w['flag'])))
    for i, w in list(D['watch'].items()):   # finished games: who really sat out
        x = GM.get(i)
        if x and x.get('bk'): w['last'] = {b: [q for q in y['hist'] if q[0] <= w['t']][-1][1] for b, y in x['bk'].items() if y['hist'][0][0] <= w['t']}
        if x and 'score' in x:
            B = box(J(f'{S}/summary?event={i}')); sat = {}
            for k in ('hid', 'aid'):
                b = B.get(w[k])
                if b: sat[k] = {n: v for n, v in (w.get(k + '_stars') or {}).items() if b.get(n, [0])[0] == 0}
            L = w.get('last') or {}
            for p in D['picks']:
                if p['id'] == i and 'score' not in p and p['b'] in L: p['score'] = x['score']; p['last'] = p['s'] * L[p['b']]
            if len(sat) == 2 and any(sat.values()) and L:
                d = round(sum(sat['aid'].values()) - sum(sat['hid'].values()), 1); ln = L.get('draftkings', next(iter(L.values()))); c = (1 if d > 0 else -1) * (x['score'][0] - x['score'][1] + ln) if d else None
                D['sat'].append(dict(id=i, t=w['t'], h=w['h'], a=w['a'], out=[[n, k[0], v, (w['flag'].get(n) or {}).get('seen')] for k in sat for n, v in sat[k].items()], line=ln, score=x['score'], cover=c))
            if len(sat) == 2 or now - when(w['t']) > dt.timedelta(days=3): del D['watch'][i]
        elif now - when(w['t']) > dt.timedelta(days=5): del D['watch'][i]
    C = [q['cover'] for q in D['sat'] if q['cover']]; O = [o for q in D['sat'] for o in q['out']]
    D['record'] = dict(rec([p for p in D['picks'] if 'score' in p]), open=sum('score' not in p for p in D['picks'])); D['hindsight'] = dict(games=len(D['sat']), w=sum(c > 0 for c in C), l=sum(c < 0 for c in C), stars_out=len(O), flagged_before_tip=sum(1 for o in O if o[3]))
    D['updated_at'] = iso; json.dump(D, open(F, 'w'), separators=(',', ':'))
    print('ABSENCE upcoming', len(up), '| teams', len(ids), '| stars', sum(len(stars(D['teams'].get(t))) for t in ids if (D['teams'].get(t) or {}).get('last')), '| flags', [(w['a'] + ' @ ' + w['h'], n, f['src']) for w in D['watch'].values() for n, f in w['flag'].items()], '| record', D['record'], '| sat', D['hindsight'])
if __name__ == '__main__': main()
