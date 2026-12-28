# EARLY-LINE WATCHER, PAPER ONLY (Dec 23 2026, user: "get the lines as early as possible ... implement asap"). Never bets, never alerts, 0 Odds API credits.
# Reads one free feed (Action Network: DraftKings, FanDuel) about every 75 s for today + tomorrow, men's and women's college basketball and the NBA. Saves when each book's first spread/total
# appeared, whether we truly caught it (we had looked in the 6 minutes before), and how long the first number lasted.
# PRE-REGISTERED OP1 (before any game): women's model (ncaaw_model.json, frozen settings) at the FIRST number we truly caught at either book. Paper pick = our side when that number is >= 3 points
#   better than ours. Counts only if the same number (or better for us) was still there at the first look 5+ minutes later (time to get a bet down). READ at 100 graded: PASS = > 52.4% wins AND average move
#   to that book's last pre-tip line > 0 with its 90% range above 0. Dead at 50 if the average move is <= 0. Injuries are not in the number.
import json, os, re, sys, time, math, unicodedata, urllib.request, datetime as dt
from zoneinfo import ZoneInfo
F = 'line_watch_full.json'; NY = ZoneInfo('America/New_York'); AN = {'68': 'draftkings', '69': 'fanduel', '1968': 'fanduel'}
utc = lambda: dt.datetime.now(dt.timezone.utc); iso = lambda d: d.strftime('%Y-%m-%dT%H:%M:%SZ'); when = lambda t: dt.datetime.fromisoformat(t.replace('Z', '+00:00'))
def J(u):
    for a in range(2):
        try:
            with urllib.request.urlopen(urllib.request.Request(u, headers={'User-Agent': 'Mozilla/5.0', 'accept': 'application/json'}), timeout=20) as r: return json.load(r)
        except Exception: time.sleep(1.5)
    return None
def toks(x):
    x = unicodedata.normalize('NFD', x or '').encode('ascii', 'ignore').decode().lower().replace('&', ' and ').replace("'", '')
    x = re.sub(r'\(w\)|\blady\b|\buniversity\b', ' ', x); x = re.sub(r'\b(state|saint)\b', 'st', x); return set(re.sub(r'[^a-z0-9 ]', ' ', x).split())
sim = lambda a, b: len(a & b) / max(1, len(a | b))
def lines(g):   # {book: {'s': [home spread, home price, away price], 't': [total, over, under]}} main pregame lines only
    o = {}
    for b, bk in AN.items():
        ev = ((g.get('markets') or {}).get(b) or {}).get('event') or {}
        for k, nm, A, B in (('s', 'spread', 'home', 'away'), ('t', 'total', 'over', 'under')):
            S = {x.get('side'): x for x in ev.get(nm) or [] if not x.get('is_live') and not x.get('is_alt_market') and x.get('value') is not None}
            if A not in S or B not in S: continue
            if k == 's' and abs(S[A]['value'] + S[B]['value']) > .01 or k == 't' and S[A]['value'] != S[B]['value']: continue
            o.setdefault(bk, {})[k] = [float(S[A]['value']), S[A].get('odds'), S[B].get('odds')]
    return o
def step(D, lg, games, t, prev):
    """games = [(id, start, home, away, lines)]; prev = time of the last good look at this league+day (None = first look). Returns number of new first lines."""
    new = 0
    for i, start, h, a, L in games:
        if when(start) <= t: continue
        x = D['games'].setdefault(lg + str(i), dict(lg=lg, t=start, h=h, a=a, bk={})); x['t'] = start
        for b, m in L.items():
            for k, v in m.items():
                y = x['bk'].setdefault(b, {}).get(k)
                if y is None: x['bk'][b][k] = dict(t0=iso(t), caught=bool(prev and (t - prev).total_seconds() <= 360), first=v, cur=v, ch=None, l5=None, n=0); new += 1; continue
                if v[0] != y['cur'][0]: y['n'] += 1
                if v[0] != y['first'][0] and y['ch'] is None: y['ch'] = round((t - when(y['t0'])).total_seconds() / 60, 1)
                if y['l5'] is None and (t - when(y['t0'])).total_seconds() >= 300: y['l5'] = v
                y['cur'] = v; y['at'] = iso(t)
    return new
def opened(D):   # Dec 23, user: log every women's line that OPENS 3+ points off our number, also the ones gone within 5 minutes. Log only: the OP1 pick rule is unchanged.
    for i, x in D['games'].items():
        if x['lg'] != 'W' or x.get('fair') is None: continue
        for b, m in x['bk'].items():
            y = m.get('s')
            if not y or not y['caught']: continue
            s = 1 if y['first'][0] >= x['fair'] else -1; line = s * y['first'][0]; e = round(line - s * x['fair'], 1)
            if e < 3: continue
            o = next((q for q in D.setdefault('openers', []) if q['id'] == i and q['b'] == b), None)
            if o is None: o = dict(id=i, t=x['t'], h=x['h'], a=x['a'], b=b, s=s, line=line, price=y['first'][1 if s == 1 else 2], fair=x['fair'], e=e, at=y['t0'], held=None); D['openers'].append(o)
            if y['l5'] is not None: o['held'] = s * y['l5'][0] >= line
            o['last'] = s * y['cur'][0]; o['moved_min'] = y['ch']
            if 'score' in x: o['score'] = x['score']
def picks(D, fair):
    for i, x in D['games'].items():
        if x['lg'] != 'W' or x.get('pick') is not None: continue
        f = x.get('fair') if x.get('fair') is not None else fair(x)
        if f is None: continue
        x['fair'] = f; best = None
        for b, m in x['bk'].items():
            y = m.get('s')
            if not y or not y['caught'] or y['l5'] is None: continue
            for s in (1, -1):
                line = s * y['first'][0]; e = line - s * f; ok = s * y['l5'][0] >= line
                if e >= 3 and ok and (best is None or e > best['e']): best = dict(s=s, line=line, price=y['first'][1 if s == 1 else 2], b=b, e=round(e, 1), at=y['t0'])
        if best: x['pick'] = best
def grade(D, M):
    G = M.get('games', {})
    for x in D['games'].values():
        if x.get('eid') in G and 'score' in G[x['eid']] and 'score' not in x: x['score'] = G[x['eid']]['score']
def summary(D, t):
    R = [x for x in D['games'].values() if (x.get('pick') and 'score' in x)] + D['old']; w = l = 0; mv = []
    for x in R:
        p = x['pick']; c = p['s'] * (x['score'][0] - x['score'][1]) + p['line']; w += c > 0; l += c < 0; mv.append(p['line'] - p['s'] * x['bk'][p['b']]['s']['cur'][0])
    n = len(mv); m = sum(mv) / n if n else None; se = (sum((v - m) ** 2 for v in mv) / (n - 1)) ** .5 / n ** .5 if n > 1 else None
    D['record'] = dict(w=w, l=l, n=n, move=None if m is None else round(m, 2), lo=None if se is None else round(m - 1.645 * se, 2), hi=None if se is None else round(m + 1.645 * se, 2), open=sum(1 for x in D['games'].values() if x.get('pick') and 'score' not in x))
    D['stats'] = {}
    for lg in ('M', 'W', 'B'):
        for b in ('draftkings', 'fanduel'):
            for k in ('s', 't'):
                Y = [(x['bk'][b][k], x['t']) for x in D['games'].values() if x['lg'] == lg and k in x['bk'].get(b, {}) and x['bk'][b][k]['caught']]
                Y = [y for y, s in Y if (t - when(y['t0'])).total_seconds() >= 1800]
                if Y: D['stats'][f'{lg} {b} {k}'] = dict(n=len(Y), same15=round(sum(y['ch'] is None or y['ch'] > 15 for y in Y) / len(Y), 2), same30=round(sum(y['ch'] is None or y['ch'] > 30 for y in Y) / len(Y), 2))
    for i in [i for i, x in D['games'].items() if (t - when(x['t'])).days >= 5]:
        x = D['games'].pop(i)
        if x.get('pick') and 'score' in x: D['old'].append(x)
        for b, m in x['bk'].items():
            for k, y in m.items(): D['log'].append([x['lg'], x['t'][:10], b, k, y['t0'], int(y['caught']), y['ch'], y['first'][0], y['cur'][0]])
def fairs():
    M = json.load(open('ncaaw_model.json')); R = M['R']; hca = M['params'][4]; E = []
    for k in range(3):
        d = (utc().astimezone(NY) + dt.timedelta(days=k)).strftime('%Y%m%d')
        for e in (J(f'https://site.api.espn.com/apis/site/v2/sports/basketball/womens-college-basketball/scoreboard?dates={d}&groups=50&limit=500') or {}).get('events', []):
            c = e['competitions'][0]; s = {x['homeAway']: x['team'] for x in c['competitors']}
            if len(s) == 2: E.append((e['id'], when(e['date']), s['home']['id'], s['away']['id'], toks(s['home'].get('displayName')), toks(s['away'].get('displayName')), bool(c.get('neutralSite'))))
    def f(x):
        t, h, a = when(x['t']), toks(x['h']), toks(x['a']); best = None
        for eid, et, hi, ai, ht, at, nu in E:
            if abs((t - et).total_seconds()) > 3 * 3600: continue
            for sw in (0, 1):
                p, q = (sim(h, ht), sim(a, at)) if not sw else (sim(h, at), sim(a, ht))
                if min(p, q) >= .5 and (best is None or p + q > best[0]): best = (p + q, eid, hi, ai, nu, sw)
        if not best or best[2] not in R or best[3] not in R: return None
        x['eid'] = best[1]; m = R[best[2]] - R[best[3]] + (0 if best[4] else hca)
        if best[5]: return None   # home/away listed the other way round: skip rather than guess
        return round(-m, 1)
    return M, f
def main(minutes, save):
    try: D = json.load(open(F))
    except Exception: D = dict(schema='line_watch_v1', note='PAPER TEST ONLY: first college basketball lines at DraftKings and FanDuel. Never bets, never alerts.', games={}, old=[], log=[])
    end = time.time() + minutes * 60; seen = {}; tf = 0; ts = time.time(); M, fair = {}, (lambda x: None); dirty = False; n = 0
    while True:
        t = utc(); s0 = time.time()
        if s0 - tf > 1800:
            try: M, fair = fairs()
            except Exception as e: print('fair error', type(e).__name__, str(e)[:100])
            tf = s0
        for lg, k in (('M', 'ncaab'), ('W', 'ncaaw'), ('B', 'nba')):   # B = NBA, added Dec 23 for the NBA opening-totals paper test (his yes)
            for d in (0, 1):
                day = (t.astimezone(NY) + dt.timedelta(days=d)).strftime('%Y%m%d'); j = J(f'https://api.actionnetwork.com/web/v2/scoreboard/{k}?period=game&bookIds=68,69,1968&date={day}' + ('&division=D1' if lg == 'M' else ''))
                if j is None: continue
                G = []
                for g in j.get('games', []):
                    T = {x['id']: x.get('full_name') for x in g.get('teams', [])}
                    if g.get('status') in (None, 'scheduled') and g.get('home_team_id') in T and g.get('away_team_id') in T: G.append((g['id'], g['start_time'], T[g['home_team_id']], T[g['away_team_id']], lines(g)))
                t = utc(); new = step(D, lg, G, t, seen.get((lg, day))); seen[(lg, day)] = t; dirty |= new > 0; n += new
                if new: print(t.astimezone(NY).strftime('%H:%M:%S'), lg, day, 'new first lines', new)
        picks(D, fair); opened(D); last = time.time() + 80 >= end
        if last or time.time() - ts > 1200 and dirty or time.time() - ts > 3600:
            grade(D, M); opened(D); summary(D, utc()); D['updated_at'] = iso(utc()); json.dump(D, open(F, 'w'), separators=(',', ':')); ts = time.time(); dirty = False
            if save: os.system('bash auto/line_watch_save.sh')
        if last: break
        time.sleep(max(5, 75 - (time.time() - s0)))
    print('new first lines', n, '| games', len(D['games']), '| record', D['record'], '| stats', D['stats'])
if __name__ == '__main__': main(float(sys.argv[1]) if len(sys.argv) > 1 else 1, len(sys.argv) > 2)
