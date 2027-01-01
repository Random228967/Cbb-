# NHL shots on goal PAPER TEST (user request, Dec 31 2026). Never bets, never alerts, never touches the Picks tab. Built from his Gemini module (ICE-EDGE v3.0) after testing it.
# Kept from the module: fair price from both sides of each book (Shin), only 45% of our gap to the market is trusted (and big gaps less), 3.2% minimum edge, prices no longer than 190, scratched = void, closing price, 100-pick gate.
# Replaced: its LightGBM + simulator. On 44,000 player games it had not seen (2025-26, 2026-27) the simple projection below beat it both seasons (research on branch claude/nhl-sog).
# Dec 31 update: also uses teammates out (injury list), recent power-play time, tired teams and first games back. Goalie, win chance and game total were tested and did not help, so they are left out.
# Not adjusted for: announced line changes before they are played, referees. Anyone on ESPN's injury list, or back after 14+ days, gets no pick.
# Two tests: 'books' = 3.2%+ better than the other books near game time (Odds API); 'open' = DraftKings' first price of the day from ESPN's free feed, 0 credits.
# Stats: MoneyPuck.com (free for non-commercial use with credit). Raw files are never saved here. Odds API: 1 credit per game, 1 more near puck drop only for games with a pick.
# MODE=daily: grade, then rebuild ratings. MODE=scan: look at prices.
import json, os, re, sys, math, csv, io, zipfile, itertools, collections, unicodedata, statistics as st, datetime as dt, urllib.request, urllib.parse, urllib.error
from zoneinfo import ZoneInfo
ET, LF, RF = ZoneInfo('America/New_York'), 'nhl_sog_ledger.json', 'nhl_sog_ratings.json'
HR, HT, HTP, K, W, OFF, HOME, AWAY, NBR = 80, 8, 1.5, 150, .4, .5, 1.0036, .9645, 20      # chosen on 2023-25 only
SIG = [-0.0543, 0.3956, 0.1037, 0.1215, -0.035, 0.0186, 0.0332, -0.0524, 0.0677]   # const, teammates out, power-play mates out, recent power play, tired, opponent tired, defenseman, back after 10+ days, player level (fitted on 2023-25 only)
FILL = dict(F=9.5, D=14.); TRUST, EDGE, CAP, FLOOR, DAYCAP, MAXGAP = .45, .032, 190, 3000, 30, .18
SEVEN_EDGE = .04   # third test, from Jan 1 2027: read once at 150 graded (works only if average value is above 0 with its by-day 90% interval above 0), dead at 75 if average value <= 0
AM_BOOKS, AM_EDGE, AM_CAP = {'betmgm': 'mgm', 'betrivers': 'rivers'}, .02, 20   # fourth test (his yes, Jan 1 2027, study SOG5): BetMGM and BetRivers at 7:25 AM ET, and 8:25 when one had no prices yet. Each book: dead at 50 graded if average value <= 0, read at 100. At most 20 credits a morning
OPEN_TRUST, OPEN_EDGE = .5, .02   # chosen Dec 31 2026 on DraftKings openers Oct-Dec 2026, so only games after that count as evidence
MINE = ('draftkings', 'fanduel', 'fanatics'); BOOKS = MINE + ('betmgm', 'williamhill_us', 'betrivers', 'espnbet', 'hardrockbet', 'betonlineag', 'pinnacle')
FIX = {'L.A': 'LAK', 'N.J': 'NJD', 'S.J': 'SJS', 'T.B': 'TBL'}
TEAM = dict(zip('Anaheim Ducks|Boston Bruins|Buffalo Sabres|Carolina Hurricanes|Columbus Blue Jackets|Calgary Flames|Chicago Blackhawks|Colorado Avalanche|Dallas Stars|Detroit Red Wings|Edmonton Oilers|Florida Panthers|Los Angeles Kings|Minnesota Wild|Montreal Canadiens|New Jersey Devils|Nashville Predators|New York Islanders|New York Rangers|Ottawa Senators|Philadelphia Flyers|Pittsburgh Penguins|Seattle Kraken|San Jose Sharks|St Louis Blues|Tampa Bay Lightning|Toronto Maple Leafs|Utah Mammoth|Vancouver Canucks|Vegas Golden Knights|Winnipeg Jets|Washington Capitals'.split('|'), 'ANA BOS BUF CAR CBJ CGY CHI COL DAL DET EDM FLA LAK MIN MTL NJD NSH NYI NYR OTT PHI PIT SEA SJS STL TBL TOR UTA VAN VGK WPG WSH'.split()))
fold = lambda s: re.sub('[^a-z ]', '', ''.join(c for c in unicodedata.normalize('NFKD', str(s).replace('ø', 'o').replace('Ø', 'O').replace('-', ' ')) if not unicodedata.combining(c)).lower()).strip()
code = lambda n: {fold(k): v for k, v in TEAM.items()}.get(fold(n))
def L(f, d):
    try: return json.load(open(f))
    except FileNotFoundError: return d
def get(u, t=60):
    r = urllib.request.urlopen(urllib.request.Request(u, headers={'User-Agent': 'Mozilla/5.0 (Deep Edge research)'}), timeout=t); return r.read(), r.headers
# ---------- ratings ----------
def rows_from(b, y):
    z = zipfile.ZipFile(io.BytesIO(b)); G = {}
    for r in csv.DictReader(io.TextIOWrapper(z.open([x for x in z.namelist() if x.endswith('.csv')][0]), 'utf8')):
        s = r['situation']
        if s not in ('all', '5on4') or int(r['gameId']) // 10000 % 100 != 2 or r['position'] == 'G': continue
        d = r['gameDate'].replace('-', ''); g = G.setdefault((r['gameId'], r['playerId']), dict(y=y, d=f'{d[:4]}-{d[4:6]}-{d[6:8]}', g=r['gameId'], p=r['playerId'], nm=r['name'], t=FIX.get(r['playerTeam'], r['playerTeam']), o=FIX.get(r['opposingTeam'], r['opposingTeam']), h=r['home_or_away'] == 'HOME', pos='D' if r['position'] == 'D' else 'F', pp=(0, 0, 0)))
        g['all' if s == 'all' else 'pp'] = (float(r['icetime']) / 60, float(r['I_F_shotsOnGoal']), float(r['I_F_shotAttempts']))
    return [g for g in G.values() if 'all' in g and g['all'][0] > 0]
days = lambda a, b: (dt.date.fromisoformat(a) - dt.date.fromisoformat(b)).days
def lineup(L):   # L = last game's skaters, 'out' = missing now. Missing minutes go to the others, less what a fill-in plays
    r = {}
    for pos in 'FD': C = [x for x in L if x['pos'] == pos]; t = sum(x['ev'] for x in C); r[pos] = math.log(t / max(1, t - sum(max(0, x['ev'] - FILL[pos]) for x in C if x['out']))) if t else 0
    p = sum(x['pp'] for x in L); r['pp'] = min(.6, sum(x['pp'] for x in L if x['out']) / p) if p else 0; return r
def signals(c, T, mu, d, last, olast): return [1, T[c['pos']], T['pp'] * (c['pp'] > .5), math.log((c['pr'] + 1) / (c['pp'] + 1)), float(bool(last) and days(d, last) == 1), float(bool(olast) and days(d, olast) == 1), float(c['pos'] == 'D'), float(days(d, c['last']) >= 10), math.log(max(mu, .05))]
lift = lambda x: math.exp(sum(a * b for a, b in zip(SIG, x)))
class Model:   # everything is learned from games already played, in date order
    def __init__(s): s.P, s.O, s.L, s.LO, s.hist, s.LG, s.LD, s.X = {}, {}, collections.defaultdict(lambda: [1e-9] * 6), [1e-9, 1e-9], [], {}, {}, []; s.keep = False
    def opp(s, t): o = s.O.get(t, (0, 0)); return (o[0] + 15) / (o[1] + 15)
    def base(s, p, pos, y):
        q = s.P.get(p)
        if not q or q['n'] < 5: return None
        l, c, mu = s.L[pos], OFF if q['y'] != y else 1, 0
        for i in (0, 1):
            T, S, A = (x * c for x in q['r'][i]); lt, ls, la = l[3 * i:3 * i + 3]; k = K if i == 0 else K / 4; mu += ((1 - W) * S + W * A * ls / la + k * ls / lt) / (T + k) * q['m'][i] / q['w']
        return mu
    def card(s, p): q = s.P[p]; return dict(ev=q['m'][0] / q['w'], pp=q['m'][1] / q['w'], pr=q['s'], pos=q['pos'], last=q['last'])
    def day(s, G):
        now = collections.defaultdict(set)
        for g in G: now[g['t']].add(g['p'])
        T = {t: lineup([s.card(p) | dict(out=p not in v) for p in s.LG.get(t, [])]) for t, v in now.items()}
        for g in G:
            b = s.base(g['p'], g['pos'], g['y'])
            if b is not None:
                m0 = b * s.opp(g['o']) * (HOME if g['h'] else AWAY); x = signals(s.card(g['p']), T[g['t']], m0, g['d'], s.LD.get(g['t']), s.LD.get(g['o'])); mu = m0 * lift(x)
                if s.keep: s.X.append((g, m0, x, mu))
                if mu >= 1.2: s.hist.append((g['d'], g['all'][1], mu))
        ar, at, ap, TA = .5 ** (1 / HR), .5 ** (1 / HT), .5 ** (1 / HTP), collections.Counter()
        for g in G:
            q = s.P.setdefault(g['p'], dict(n=0, y=g['y'], r=[[0] * 3, [0] * 3], m=[0, 0], w=0, s=g['pp'][0]))
            if q['y'] != g['y']: q['r'] = [[x * OFF for x in v] for v in q['r']]; q['m'] = [x * OFF for x in q['m']]; q['w'] *= OFF; q['y'] = g['y']
            for i, v in enumerate((tuple(a - b for a, b in zip(g['all'], g['pp'])), g['pp'])):
                q['r'][i] = [x * ar + z for x, z in zip(q['r'][i], v)]; q['m'][i] = q['m'][i] * at + v[0]
                for j in range(3): s.L[g['pos']][3 * i + j] += v[j]
            q['w'] = q['w'] * at + 1; q['n'] += 1; q['s'] = q['s'] * ap + g['pp'][0] * (1 - ap); q.update(nm=g['nm'], t=g['t'], pos=g['pos'], last=g['d']); TA[(g['t'], g['o'])] += g['all'][1]
        for n in TA.values(): s.LO[0] += n; s.LO[1] += 1
        for (t, o), n in TA.items(): q = s.O.get(o, (0, 0)); s.O[o] = (q[0] * .97 + n / (s.LO[0] / s.LO[1]), q[1] * .97 + 1)
        s.LG.update({t: sorted(v) for t, v in now.items()}); s.LD.update({t: G[0]['d'] for t in now})
    def adj(s, d):   # league-wide drift: said vs happened over the last 45 days
        c = str(dt.date.fromisoformat(d) - dt.timedelta(45)); h = [x for x in s.hist if x[0] >= c]; return (sum(x[1] for x in h) + 3000) / (sum(x[2] for x in h) + 3000)
def build(R, keep=False):
    R.sort(key=lambda g: (g['d'], g['g'], g['p'])); M = Model(); M.keep = keep
    for _, v in itertools.groupby(R, key=lambda g: g['d']): M.day(list(v))
    return M
def ratings(M, y, now):
    th = max(q['last'] for q in M.P.values()); P = []
    for p, q in M.P.items():
        b = M.base(p, q['pos'], y)
        if b is not None and q['y'] == y: P.append(dict(id=int(p), n=q['nm'], t=q['t'], mu=round(b, 4), **{k: round(v, 3) if isinstance(v, float) else v for k, v in M.card(p).items()}))
    L = {t: [M.card(p) | dict(id=int(p)) for p in v] for t, v in M.LG.items()}
    return dict(schema='nhl_sog_ratings_v2', at=now, through=th, last=M.LD, lineups={t: [{k: round(x, 3) if isinstance(x, float) else x for k, x in c.items()} for c in v] for t, v in L.items()}, adj=round(M.adj(th), 4), teams={t: round(M.opp(t), 4) for t in M.O}, players=P, credit='MoneyPuck.com')
# ---------- prices ----------
q_ = lambda o: -o / (100 - o) if o < 0 else 100 / (100 + o); dec = lambda o: 1 + o / 100 if o > 0 else 1 + 100 / -o
def shin(o, u):   # fair chance of the over
    a, b = q_(o), q_(u); S = a + b
    if S <= 1 + 1e-6: return a / S
    f = lambda z, x: (math.sqrt(z * z + 4 * (1 - z) * x * x / S) - z) / (2 * (1 - z)); lo, hi = 0., .999
    for _ in range(60): m = (lo + hi) / 2; lo, hi = (m, hi) if f(m, a) + f(m, b) > 1 else (lo, m)
    return f(lo, a) / (f(lo, a) + f(lo, b))
def p_over(mu, line):
    r, c = NBR, 0
    for x in range(int(line) + 1): c += math.exp(math.lgamma(x + r) - math.lgamma(r) - math.lgamma(x + 1) + r * math.log(r / (r + mu)) + x * math.log(mu / (r + mu)))
    return min(.99, max(.01, 1 - c))
lgt = lambda p: math.log(p / (1 - p))
def blend(m, p): d = lgt(p) - lgt(m); z = lgt(m) + TRUST * math.copysign(math.log1p(abs(d)), d); return 1 / (1 + math.exp(-z))
def board(ev):   # {(player, line): {book: (over, under)}}; half lines with both sides only
    B = {}
    for b in ev.get('bookmakers', []):
        for m in b.get('markets', []):
            if m.get('key') != 'player_shots_on_goal': continue
            for o in m['outcomes']:
                if o.get('point') is not None and o['point'] % 1 == .5 and o['name'] in ('Over', 'Under'): B.setdefault((o['description'], o['point']), {}).setdefault(b['key'], {})[o['name']] = o['price']
    return {k: v for k, v in ((k, {b: (x['Over'], x['Under']) for b, x in v.items() if len(x) == 2}) for k, v in B.items()) if v}
def sub(a, b): i = iter(b); return a != b and 0 < len(b) - len(a) <= 2 and a[:1] == b[:1] and all(c in i for c in a)   # MoneyPuck drops accented letters: Sttzle = Stutzle
def who(name, teams, RT):   # fails closed: two matches = no pick (two Sebastian Ahos, two Elias Petterssons)
    C = [p for p in RT['players'] if p['t'] in teams]; n = fold(name); tail = lambda x: x.split(' ', 1)[-1]
    for f in (lambda x: x == n, lambda x: tail(x) == tail(n) and x[:1] == n[:1], lambda x: sub(x, n), lambda x: sub(tail(x), tail(n)) and x[:1] == n[:1]):
        X = [p for p in C if f(fold(p['n']))]
        if X: return X[0] if len(X) == 1 else None
    return None
def project(p, h, a, day, RT, inj):   # shots expected tonight, with tonight's injury list
    hm = p['t'] == h; t, o = (h, a) if hm else (a, h); m0 = p['mu'] * RT['teams'].get(o, 1) * (HOME if hm else AWAY)
    return m0 * lift(signals(p, lineup([c | dict(out=c['id'] in inj['ids']) for c in RT['lineups'].get(t, [])]), m0, day, RT['last'].get(t), RT['last'].get(o))) * RT['adj']
def able(name, p, day, inj):
    if not p: return 'not matched'
    if p['id'] in inj['ids'] or fold(name) in inj['names'] or fold(p['n']) in inj['names']: return 'on the injury list'
    if days(day, p['last']) >= 14: return 'back after 14+ days'
eastern = lambda t: dt.datetime.fromisoformat(t.replace('Z', '+00:00')).astimezone(ET).strftime('%Y-%m-%d')
def look(ev, RT, inj, now):
    h, a = code(ev['home_team']), code(ev['away_team']); B = board(ev); day = eastern(ev['commence_time']); best, main, stat = {}, {}, collections.Counter()
    if not h or not a: return [], [], {'team name not known': 1}
    for (name, line), bk in B.items():
        p = who(name, (h, a), RT)
        no = able(name, p, day, inj)
        if no: stat[no] += 1; continue
        mu = project(p, h, a, day, RT, inj); mod = p_over(mu, line); F = {b: shin(*x) for b, x in bk.items()}
        if len(F) >= 3 and (p['id'] not in main or len(F) > main[p['id']][0]): main[p['id']] = (len(F), dict(p=p['id'], d=day, t=p['t'], line=line, k=round(st.median(F.values()), 4), m=round(mod, 4)))
        for b in MINE:
            ref = [v for k, v in F.items() if k != b]
            if b not in bk or len(ref) < 2: continue
            m = st.median(ref)
            if abs(mod - m) > MAXGAP: stat['too far from the market'] += 1; continue
            f = blend(m, mod)
            for side, pr, x, mk in (('Over', bk[b][0], f, m), ('Under', bk[b][1], 1 - f, 1 - m)):
                e = x * dec(pr) - 1
                if e >= EDGE and abs(pr) <= CAP and e > best.get(p['id'], {}).get('edge', 0): best[p['id']] = dict(arm='books', pick_id=f"nhlsog_{ev['id']}_{p['id']}", event=ev['id'], player=p['n'], pid=p['id'], team=p['t'], day=day, game=f'{a} @ {h}', commence_time=ev['commence_time'], line=line, side=side, book=b, price=pr, proj=round(mu, 2), model=round(mod if side == 'Over' else 1 - mod, 4), market=round(mk, 4), edge=round(e, 4), books=len(F), logged_at=now, status='OPEN')
    return list(best.values()), [v[1] for v in main.values()], stat
ESPN = {'LA': 'LAK', 'NJ': 'NJD', 'SJ': 'SJS', 'TB': 'TBL', 'UTAH': 'UTA'}; SITE, CORE = 'https://site.api.espn.com/apis/site/v2/sports/hockey/nhl', 'https://sports.core.api.espn.com/v2/sports/hockey/leagues/nhl'
def amer(x):
    if x is None: return None
    x = str(x).strip().replace('+', ''); return 100 if x.lower() == 'even' else int(float(x))
def games(n):
    o = {}
    for k in (0, 1):
        for e in json.loads(get(f"{SITE}/scoreboard?dates={(n.astimezone(ET) + dt.timedelta(k)).strftime('%Y%m%d')}")[0]).get('events', []):
            c = {x['homeAway']: x['team']['abbreviation'] for x in e['competitions'][0]['competitors']}
            if e['season']['type'] == 2: o[e['id']] = dict(id=e['id'], start=e['date'], h=ESPN.get(c['home'], c['home']), a=ESPN.get(c['away'], c['away']))
    return list(o.values())
def dk(gid):   # {(ESPN player id, line): (over, under, first over, first under)}. DraftKings rows carry no side; the over comes first (checked against 400 paid prices)
    G = {}
    try: items = json.loads(get(f'{CORE}/events/{gid}/competitions/{gid}/odds/100/propBets?limit=1000')[0]).get('items', [])
    except urllib.error.HTTPError as x:
        if x.code == 404: return {}   # Jan 1 2027 fix: no props posted for this game yet; before, one such game stopped the check of every other game
        raise
    for x in items:
        a = re.search(r'athletes/(\d+)', (x.get('athlete') or {}).get('$ref', '')); t = x.get('odds', {})
        if x.get('type', {}).get('id') == '42' and a: G.setdefault(a[1], []).append((t.get('total', {}).get('value'), amer(t.get('american', {}).get('value')), t.get('total', {}).get('open'), amer(t.get('american', {}).get('open'))))
    return {(a, float(v[0][0])): (v[0][1], v[1][1], v[0][3], v[1][3]) for a, v in G.items() if len(v) == 2 and v[0][0] and v[0][0] == v[1][0] and v[0][1] and v[1][1] and float(v[0][0]) % 1 == .5}
def name_of(a, D):
    if a not in D['names']: D['names'][a] = json.loads(get(f'{CORE}/athletes/{a}')[0])['displayName']
    return D['names'][a]
def openers(g, D, RT, inj, now, S=()):   # each player once, at the first price seen; S = (team, day) of games not played yet, so tomorrow's tired teams are known
    N, s, day, seen = [], collections.Counter(), eastern(g['start']), D['open_seen'].setdefault(g['id'], dict(at=now, p=[]))
    y = str(dt.date.fromisoformat(day) - dt.timedelta(1)); RT = RT | dict(last=RT['last'] | {t: y for t, d in S if d == y})
    for (a, line), (o, u, o0, u0) in dk(g['id']).items():
        if a in seen['p']: continue
        seen['p'].append(a)
        name = name_of(a, D); p = who(name, (g['h'], g['a']), RT); no = able(name, p, day, inj)
        if no: s[no] += 1; continue
        mu = project(p, g['h'], g['a'], day, RT, inj); mod, m = p_over(mu, line), shin(o, u); s['checked'] += 1
        if abs(mod - m) > MAXGAP: s['too far from the market'] += 1; continue
        f = 1 / (1 + math.exp(-(lgt(m) + OPEN_TRUST * (lgt(mod) - lgt(m)))))
        for side, pr, x, mk, fst in (('Over', o, f, m, o0), ('Under', u, 1 - f, 1 - m, u0)):
            e = x * dec(pr) - 1
            if e >= OPEN_EDGE and abs(pr) <= CAP: N.append(dict(arm='open', pick_id=f"nhlsog_open_{g['id']}_{p['id']}", event=g['id'], player=p['n'], espn=a, pid=p['id'], team=p['t'], day=day, game=f"{g['a']} @ {g['h']}", commence_time=g['start'], line=line, side=side, book='draftkings', price=pr, first_price=fst, proj=round(mu, 2), model=round(mod if side == 'Over' else 1 - mod, 4), market=round(mk, 4), edge=round(e, 4), logged_at=now, status='OPEN'))
    return N, s
def seven(g, D, RT, inj, now):   # Jan 1 2027 (study SOG2): DraftKings' price still up at about 7:25 AM ET, 4%+ edge. One look a day, one bet a player, free feed
    N, s, day = [], collections.Counter(), eastern(g['start']); M = {}; have = {p['pick_id'] for p in D['picks']}
    for (a, line), v in dk(g['id']).items():
        if a not in M or abs(shin(v[0], v[1]) - .5) < abs(shin(*M[a][1][:2]) - .5): M[a] = (line, v)
    for a, (line, (o, u, o0, u0)) in M.items():
        name = name_of(a, D); p = who(name, (g['h'], g['a']), RT); no = able(name, p, day, inj)
        if no: s[no] += 1; continue
        mod, m = p_over(project(p, g['h'], g['a'], day, RT, inj), line), shin(o, u); s['checked'] += 1
        if abs(mod - m) > MAXGAP: s['too far from the market'] += 1; continue
        f = 1 / (1 + math.exp(-(lgt(m) + OPEN_TRUST * (lgt(mod) - lgt(m))))); e, side, pr = max((f * dec(o) - 1, 'Over', o), ((1 - f) * dec(u) - 1, 'Under', u)); i = f"nhlsog_seven_{g['id']}_{p['id']}"
        if e >= SEVEN_EDGE and abs(pr) <= CAP and i not in have: N.append(dict(arm='seven', pick_id=i, event=g['id'], player=p['n'], espn=a, pid=p['id'], team=p['t'], day=day, game=f"{g['a']} @ {g['h']}", commence_time=g['start'], line=line, side=side, book='draftkings', price=pr, first_price=o0 if side == 'Over' else u0, model=round(mod if side == 'Over' else 1 - mod, 4), market=round(m if side == 'Over' else 1 - m, 4), edge=round(e, 4), logged_at=now, status='OPEN'))
    return N, s
def am_picks(ev, g, book, RT, inj, now):   # one bet a player at the book's main line; same rule as the past study
    B, N, s, day = {}, [], collections.Counter(), eastern(g['start'])
    for (name, line), bk in board(ev).items():
        if book in bk and (name not in B or abs(shin(*bk[book]) - .5) < abs(shin(*B[name][1]) - .5)): B[name] = (line, bk[book])
    for name, (line, (o, u)) in B.items():
        p = who(name, (g['h'], g['a']), RT); no = able(name, p, day, inj)
        if no: s[no] += 1; continue
        mod, m = p_over(project(p, g['h'], g['a'], day, RT, inj), line), shin(o, u); s['checked'] += 1
        if abs(mod - m) > MAXGAP: s['too far from the market'] += 1; continue
        f = 1 / (1 + math.exp(-(lgt(m) + OPEN_TRUST * (lgt(mod) - lgt(m))))); e, side, pr = max((f * dec(o) - 1, 'Over', o), ((1 - f) * dec(u) - 1, 'Under', u))
        if e >= AM_EDGE and abs(pr) <= CAP: N.append(dict(arm=AM_BOOKS[book], pick_id=f"nhlsog_{AM_BOOKS[book]}_{g['id']}_{p['id']}", event=g['id'], player=p['n'], pid=p['id'], team=p['t'], day=day, game=f"{g['a']} @ {g['h']}", commence_time=g['start'], line=line, side=side, book=book, price=pr, model=round(mod if side == 'Over' else 1 - mod, 4), market=round(m if side == 'Over' else 1 - m, 4), edge=round(e, 4), logged_at=now, status='OPEN'))
    return N, s
def am_look(D, RT, inj, n, now, key):   # 7 and 8 AM ET only
    today = n.astimezone(ET).strftime('%Y-%m-%d')
    if n.astimezone(ET).hour not in (7, 8) or not key or not inj or L('auto/notify.json', {}).get('odds_api') == 'off': return
    A = D.setdefault('am', {}); A = D['am'] = A if A.get('day') == today else dict(day=today, used=0, seen={})
    GS = {(g['h'], g['a']): g for g in games(n) if eastern(g['start']) == today}; api = 'https://api.the-odds-api.com/v4/sports/icehockey_nhl/events'; b, hd = get(f'{api}?apiKey={key}'); left = float(hd.get('x-requests-remaining') or 0)
    for e in json.loads(b):
        g = GS.get((code(e['home_team']), code(e['away_team']))); todo = [k for k in AM_BOOKS if g and k not in A['seen'].get(g['id'], [])]
        if not todo or (dt.datetime.fromisoformat(g['start'].replace('Z', '+00:00')) - n).total_seconds() < 75 * 60: continue
        if left - 1 < FLOOR or A['used'] >= AM_CAP: print('morning look: credit limit reached'); break
        r, hd = get(f"{api}/{e['id']}/odds?" + urllib.parse.urlencode(dict(apiKey=key, bookmakers=','.join(BOOKS), markets='player_shots_on_goal', oddsFormat='american'))); left = float(hd.get('x-requests-remaining') or 0); A['used'] += int(float(hd.get('x-requests-last') or 0)); ev = json.loads(r); up = {k for v in board(ev).values() for k in v}
        for k in todo:
            if k not in up: print('morning look', g['a'], '@', g['h'], k, 'no Over/Under prices'); continue
            N, s = am_picks(ev, g, k, RT, inj, now); D['picks'] += N; A['seen'].setdefault(g['id'], []).append(k); print('morning look', g['a'], '@', g['h'], k, len(N), 'picks |', dict(s))
    print('morning look credits', A['used'], 'left', left)
def inv(p, line):   # expected shots that give this chance of the over
    lo, hi = .05, 12
    for _ in range(50): m = (lo + hi) / 2; lo, hi = (m, hi) if p_over(m, line) < p else (lo, m)
    return m
def close_dk(g, P, D, RT):   # BetMGM and BetRivers picks against DraftKings' last price, moved to our line when the line differs
    M = {}
    for (a, line), v in dk(g['id']).items():
        p = who(name_of(a, D), (g['h'], g['a']), RT); m = shin(v[0], v[1])
        if p and (p['id'] not in M or abs(m - .5) < abs(M[p['id']][1] - .5)): M[p['id']] = (line, m)
    for p in P:
        p['closed'] = True; x = M.get(p['pid'])
        if not x: p['close_note'] = 'line gone'; continue
        m = x[1] if x[0] == p['line'] else p_over(inv(x[1], x[0]), p['line']); m = m if p['side'] == 'Over' else 1 - m; p.update(close_fair=round(m, 4), close_line=x[0], clv=round(m * dec(p['price']) - 1, 4))
def close_open(g, P):
    B = dk(g['id'])
    for p in P:
        v = B.get((p['espn'], p['line'])); p['closed'] = True
        if not v: p['close_note'] = 'line gone'; continue
        m = shin(v[0], v[1]); m = m if p['side'] == 'Over' else 1 - m; p.update(close_fair=round(m, 4), clv=round(m * dec(p['price']) - 1, 4), close_price=v[p['side'] == 'Under'])
def close(ev, P):
    B = {(fold(n), l): v for (n, l), v in board(ev).items()}
    for p in P:
        v = next((v for (n, l), v in B.items() if l == p['line'] and (n == fold(p['player']) or (n.split(' ', 1)[-1] == fold(p['player']).split(' ', 1)[-1] and n[0] == fold(p['player'])[0]))), None); p['closed'] = True
        ref = [shin(*x) for b, x in (v or {}).items() if b != p['book']]
        if len(ref) < 2: p['close_note'] = 'line gone'; continue
        m = st.median(ref); m = m if p['side'] == 'Over' else 1 - m; p['close_fair'] = round(m, 4); p['clv'] = round(m * dec(p['price']) - 1, 4)
        if p['book'] in v: p['close_price'] = v[p['book']][p['side'] == 'Under']
def grade(D, R, today):
    X = {(g['d'], int(g['p'])): g['all'][1] for g in R}; TD = {(g['d'], g['t']) for g in R}; old = str(dt.date.fromisoformat(today) - dt.timedelta(4)); n = 0
    for p in D['picks']:
        if p['status'] != 'OPEN': continue
        s = X.get((p['day'], p['pid']))
        if s is not None: p['shots'] = int(s); w = (s > p['line']) == (p['side'] == 'Over'); p['status'] = 'WIN' if w else 'LOSS'; p['pnl'] = round(dec(p['price']) - 1, 4) if w else -1; n += 1
        elif (p['day'], p['team']) in TD or p['day'] < old: p['status'], p['pnl'] = 'VOID', 0
    keep, C = [], D['compare']
    for o in D['obs']:
        s = X.get((o['d'], o['p']))
        if s is not None: y = s > o['line']; C['n'] += 1; C['market'] -= math.log(o['k'] if y else 1 - o['k']); C['model'] -= math.log(o['m'] if y else 1 - o['m'])
        elif (o['d'], o['t']) not in TD and o['d'] >= old: keep.append(o)
    D['obs'] = keep; D['record'], D['record_open'], D['record_seven'], D['record_mgm'], D['record_rivers'] = (record([p for p in D['picks'] if p.get('arm', 'books') == a and p['status'] in ('WIN', 'LOSS')]) for a in ('books', 'open', 'seven', 'mgm', 'rivers')); return n
def record(G):
    c = [p['clv'] for p in G if p.get('clv') is not None]
    return dict(w=sum(p['status'] == 'WIN' for p in G), l=sum(p['status'] == 'LOSS' for p in G), n=len(G), units=round(sum(p['pnl'] for p in G), 2), clv=round(sum(c) / len(c), 4) if c else None, clv_n=len(c), beat=round(sum(x > 0 for x in c) / len(c), 3) if c else None)
def injuries(RT):
    j = json.loads(get('https://site.api.espn.com/apis/site/v2/sports/hockey/nhl/injuries')[0]); S = [(code(t.get('displayName', '')), i['athlete']['displayName']) for t in j['injuries'] for i in t['injuries']]
    if len(S) < 10: raise ValueError('injury list looks empty')
    return dict(names={fold(x) for _, x in S}, ids={p['id'] for t, x in S if t for p in [who(x, (t,), RT)] if p})
def main(mode):
    n = dt.datetime.now(dt.timezone.utc); now, today = n.strftime('%Y-%m-%dT%H:%MZ'), n.astimezone(ET).strftime('%Y-%m-%d')
    D = L(LF, dict(schema='nhl_sog_v1', note='Paper only. Never bets or alerts.', picks=[], obs=[], looks={}, credits={}, compare=dict(n=0, market=0., model=0.), record={})); D.setdefault('names', {}); D.setdefault('open_seen', {})
    if mode == 'daily':
        y = n.year if n.month >= 9 else n.year - 1; R = []
        for s in (y - 1, y): X = rows_from(get(f'https://peter-tanner.com/moneypuck/downloads/seasonPlayersSummary/skaters/{s}.zip', 300)[0], s); print(s, len(X), 'skater games'); R += X
        g = grade(D, [r for r in R if r['y'] == y], today); T = ratings(build(R), y, now); json.dump(T, open(RF, 'w'), separators=(',', ':')); D['looks'], D['open_seen'] = ({k: v for k, v in D[z].items() if (v['at'] if isinstance(v, dict) else v) >= str(n - dt.timedelta(4))[:10]} for z in ('looks', 'open_seen'))
        D['picks'] = [p for p in D['picks'] if p['status'] == 'OPEN'] + sorted((p for p in D['picks'] if p['status'] != 'OPEN'), key=lambda p: p['commence_time'])[-1500:]; print('graded', g, '| ratings', len(T['players']), 'players through', T['through'], 'drift', T['adj'], '| record', D['record'], '| openers', D['record_open'], '| 7 AM', D['record_seven'])
        try:   # the 7 AM look comes right after the new ratings; a problem here never loses the grades
            T, inj = json.loads(json.dumps(T)), None; inj = injuries(T)
            for g in games(n):
                if eastern(g['start']) != today or (dt.datetime.fromisoformat(g['start'].replace('Z', '+00:00')) - n).total_seconds() < 75 * 60: continue
                if 6 <= n.astimezone(ET).hour < 9: N, s = seven(g, D, T, inj, now); D['picks'] += N; print('7 AM', g['a'], '@', g['h'], len(N), 'picks |', dict(s))
        except Exception as x: print('7 AM look failed:', repr(x)[:200])
        try: am_look(D, T, inj, n, now, os.environ.get('ODDS_API_KEY'))
        except Exception as x: print('morning look failed:', re.sub(r'apiKey=\w+', 'apiKey=***', repr(x))[:200])
    else:
        RT = L(RF, None); key = os.environ.get('ODDS_API_KEY'); off = L('auto/notify.json', {}).get('odds_api') == 'off'
        if not RT: print('no ratings yet'); return
        if (n - dt.datetime.fromisoformat(RT['at'].replace('Z', '+00:00'))).total_seconds() > 40 * 3600: print('ratings are over 40 hours old: no picks'); return
        inj = None
        try: inj = injuries(RT)
        except Exception as x: print('injury list not readable, so no new picks this time:', type(x).__name__)
        try:   # free: DraftKings' first price of the day, from ESPN
            GS = games(n); S = {(t, eastern(g['start'])) for g in GS for t in (g['h'], g['a'])}
            for g in GS:
                m = (dt.datetime.fromisoformat(g['start'].replace('Z', '+00:00')) - n).total_seconds() / 60; P = [p for p in D['picks'] if p['event'] == g['id'] and p['status'] == 'OPEN' and not p.get('closed')]
                if m > 75 and inj:
                    N, s = openers(g, D, RT, inj, now, S)
                    if s: D['picks'] += N; print('opener', g['a'], '@', g['h'], round(m / 60, 1), 'hours out |', len(N), 'picks |', dict(s))
                elif P and 3 < m <= 75: am = [p for p in P if p['arm'] in AM_BOOKS.values()]; close_open(g, [p for p in P if p not in am]); close_dk(g, am, D, RT); print('opener close', g['a'], '@', g['h'], len(P))
        except Exception as x: print('free feed problem, will try again next hour:', repr(x)[:200])
        try: am_look(D, RT, inj, n, now, key)
        except Exception as x: print('morning look failed:', re.sub(r'apiKey=\w+', 'apiKey=***', repr(x))[:200])
        if not key or off: print('Odds API off: only the free test ran'); D['updated_at'] = now; json.dump(D, open(LF, 'w'), indent=1); return
        api = 'https://api.the-odds-api.com/v4/sports/icehockey_nhl/events'; b, hd = get(f'{api}?apiKey={key}'); left = float(hd.get('x-requests-remaining') or 0); used = D['credits'].get(today, 0); mins = lambda e: (dt.datetime.fromisoformat(e['commence_time'].replace('Z', '+00:00')) - n).total_seconds() / 60
        for e in json.loads(b):
            m, P = mins(e), [p for p in D['picks'] if p['event'] == e['id'] and p['status'] == 'OPEN' and not p.get('closed')]; first = 75 < m <= 200 and e['id'] not in D['looks']; last = 3 < m <= 75 and P
            if not first and not last: continue
            if left - 1 < FLOOR or used >= DAYCAP: print('credit limit reached:', left, 'left,', used, 'used today'); break
            if first and not inj: continue
            try:   # Jan 1 fix: one bad answer no longer loses the credit count and picks of the whole run
                r, hd = get(f"{api}/{e['id']}/odds?" + urllib.parse.urlencode(dict(apiKey=key, bookmakers=','.join(BOOKS), markets='player_shots_on_goal', oddsFormat='american'))); left = float(hd.get('x-requests-remaining') or 0); used += int(float(hd.get('x-requests-last') or 0)); ev = json.loads(r)
            except Exception as x: print('odds look failed, game skipped:', re.sub(r'apiKey=\w+', 'apiKey=***', repr(x))[:200]); continue
            if last: close(ev, P); print('close', e['away_team'], '@', e['home_team'], len(P)); continue
            if not board(ev): print('no shots prices yet', e['away_team'], '@', e['home_team']); continue
            N, O, s = look(ev, RT, inj, now); D['picks'] += N; D['obs'] += O; D['looks'][e['id']] = now; print(e['away_team'], '@', e['home_team'], round(m), 'min out |', len(N), 'picks |', len(O), 'players compared |', dict(s))
        D['credits'] = {**{k: v for k, v in D['credits'].items() if k >= str(n - dt.timedelta(40))[:10]}, today: used}; print('credits used today', used, 'left', left)
    D['updated_at'] = now; json.dump(D, open(LF, 'w'), indent=1)
if __name__ == '__main__':
    try: main(os.environ.get('MODE', 'scan'))
    except Exception as x: print('failed:', re.sub(r'apiKey=\w+', 'apiKey=***', repr(x))); raise SystemExit(1)
