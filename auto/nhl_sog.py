# NHL shots on goal PAPER TEST (user request, Dec 31 2026). Never bets, never alerts, never touches the Picks tab. Built from his Gemini module (ICE-EDGE v3.0) after testing it.
# Kept from the module: fair price from both sides of each book (Shin), only 45% of our gap to the market is trusted (and big gaps less), 3.2% minimum edge, prices no longer than 190, scratched = void, closing price, 100-pick gate.
# Replaced: its LightGBM + simulator. On 44,000 player games it had not seen (2025-26, 2026-27) the simple projection below beat it both seasons (research on branch claude/nhl-sog).
# Not adjusted for: line changes, power-play unit changes, teammates out, goalies, referees. Anyone on ESPN's injury list, or back after 14+ days, gets no pick.
# Stats: MoneyPuck.com (free for non-commercial use with credit). Raw files are never saved here. Odds API: 1 credit per game, 1 more near puck drop only for games with a pick.
# MODE=daily: grade, then rebuild ratings. MODE=scan: look at prices.
import json, os, re, sys, math, csv, io, zipfile, itertools, collections, unicodedata, statistics as st, datetime as dt, urllib.request, urllib.parse
from zoneinfo import ZoneInfo
ET, LF, RF = ZoneInfo('America/New_York'), 'nhl_sog_ledger.json', 'nhl_sog_ratings.json'
HR, HT, K, W, OFF, HOME, AWAY, NBR = 80, 5, 150, .4, .5, 1.0036, .9645, 20      # chosen on 2023-25 only
TRUST, EDGE, CAP, FLOOR, DAYCAP, MAXGAP = .45, .032, 190, 3000, 30, .18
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
class Model:   # everything is learned from games already played, in date order
    def __init__(s): s.P, s.O, s.L, s.LO, s.hist = {}, {}, collections.defaultdict(lambda: [1e-9] * 6), [1e-9, 1e-9], []
    def opp(s, t): o = s.O.get(t, (0, 0)); return (o[0] + 15) / (o[1] + 15)
    def base(s, p, pos, y):
        q = s.P.get(p)
        if not q or q['n'] < 5: return None
        l, c, mu = s.L[pos], OFF if q['y'] != y else 1, 0
        for i in (0, 1):
            T, S, A = (x * c for x in q['r'][i]); lt, ls, la = l[3 * i:3 * i + 3]; k = K if i == 0 else K / 4; mu += ((1 - W) * S + W * A * ls / la + k * ls / lt) / (T + k) * q['m'][i] / q['w']
        return mu
    def day(s, G):
        for g in G:
            b = s.base(g['p'], g['pos'], g['y'])
            if b is not None:
                mu = b * s.opp(g['o']) * (HOME if g['h'] else AWAY)
                if mu >= 1.2: s.hist.append((g['d'], g['all'][1], mu))
        ar, at, TA = .5 ** (1 / HR), .5 ** (1 / HT), collections.Counter()
        for g in G:
            q = s.P.setdefault(g['p'], dict(n=0, y=g['y'], r=[[0] * 3, [0] * 3], m=[0, 0], w=0))
            if q['y'] != g['y']: q['r'] = [[x * OFF for x in v] for v in q['r']]; q['m'] = [x * OFF for x in q['m']]; q['w'] *= OFF; q['y'] = g['y']
            for i, v in enumerate((tuple(a - b for a, b in zip(g['all'], g['pp'])), g['pp'])):
                q['r'][i] = [x * ar + z for x, z in zip(q['r'][i], v)]; q['m'][i] = q['m'][i] * at + v[0]
                for j in range(3): s.L[g['pos']][3 * i + j] += v[j]
            q['w'] = q['w'] * at + 1; q['n'] += 1; q.update(nm=g['nm'], t=g['t'], pos=g['pos'], last=g['d']); TA[(g['t'], g['o'])] += g['all'][1]
        for n in TA.values(): s.LO[0] += n; s.LO[1] += 1
        for (t, o), n in TA.items(): q = s.O.get(o, (0, 0)); s.O[o] = (q[0] * .97 + n / (s.LO[0] / s.LO[1]), q[1] * .97 + 1)
    def adj(s, d):   # league-wide drift: said vs happened over the last 45 days
        c = str(dt.date.fromisoformat(d) - dt.timedelta(45)); h = [x for x in s.hist if x[0] >= c]; return (sum(x[1] for x in h) + 3000) / (sum(x[2] for x in h) + 3000)
def build(R):
    R.sort(key=lambda g: (g['d'], g['g'], g['p'])); M = Model()
    for _, v in itertools.groupby(R, key=lambda g: g['d']): M.day(list(v))
    return M
def ratings(M, y, now):
    th = max(q['last'] for q in M.P.values()); P = []
    for p, q in M.P.items():
        b = M.base(p, q['pos'], y)
        if b is not None and q['y'] == y: P.append(dict(id=int(p), n=q['nm'], t=q['t'], mu=round(b, 3), min=round(sum(q['m']) / q['w'], 1), last=q['last']))
    return dict(schema='nhl_sog_ratings_v1', at=now, through=th, adj=round(M.adj(th), 4), teams={t: round(M.opp(t), 4) for t in M.O}, players=P, credit='MoneyPuck.com')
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
def who(name, teams, RT):   # fails closed: two matches = no pick (two Sebastian Ahos, two Elias Petterssons)
    C = [p for p in RT['players'] if p['t'] in teams]; n = fold(name); X = [p for p in C if fold(p['n']) == n]
    if not X and ' ' in n: X = [p for p in C if fold(p['n']).split(' ', 1)[-1] == n.split(' ', 1)[1] and fold(p['n'])[0] == n[0]]
    return X[0] if len(X) == 1 else None
def look(ev, RT, inj, now):
    h, a = code(ev['home_team']), code(ev['away_team']); B = board(ev); day = dt.datetime.fromisoformat(ev['commence_time'].replace('Z', '+00:00')).astimezone(ET).strftime('%Y-%m-%d'); best, main, stat = {}, {}, collections.Counter()
    if not h or not a: return [], [], {'team name not known': 1}
    for (name, line), bk in B.items():
        p = who(name, (h, a), RT)
        if not p: stat['not matched'] += 1; continue
        if fold(name) in inj or fold(p['n']) in inj: stat['on the injury list'] += 1; continue
        if (dt.date.fromisoformat(day) - dt.date.fromisoformat(p['last'])).days >= 14: stat['back after 14+ days'] += 1; continue
        hm = p['t'] == h; mu = p['mu'] * RT['teams'].get(a if hm else h, 1) * (HOME if hm else AWAY) * RT['adj']; mod = p_over(mu, line); F = {b: shin(*x) for b, x in bk.items()}
        if len(F) >= 3 and (p['id'] not in main or len(F) > main[p['id']][0]): main[p['id']] = (len(F), dict(p=p['id'], d=day, t=p['t'], line=line, k=round(st.median(F.values()), 4), m=round(mod, 4)))
        for b in MINE:
            ref = [v for k, v in F.items() if k != b]
            if b not in bk or len(ref) < 2: continue
            m = st.median(ref)
            if abs(mod - m) > MAXGAP: stat['too far from the market'] += 1; continue
            f = blend(m, mod)
            for side, pr, x, mk in (('Over', bk[b][0], f, m), ('Under', bk[b][1], 1 - f, 1 - m)):
                e = x * dec(pr) - 1
                if e >= EDGE and abs(pr) <= CAP and e > best.get(p['id'], {}).get('edge', 0): best[p['id']] = dict(pick_id=f"nhlsog_{ev['id']}_{p['id']}", event=ev['id'], player=p['n'], pid=p['id'], team=p['t'], day=day, game=f'{a} @ {h}', commence_time=ev['commence_time'], line=line, side=side, book=b, price=pr, proj=round(mu, 2), model=round(mod if side == 'Over' else 1 - mod, 4), market=round(mk, 4), edge=round(e, 4), books=len(F), logged_at=now, status='OPEN')
    return list(best.values()), [v[1] for v in main.values()], stat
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
    D['obs'] = keep; G = [p for p in D['picks'] if p['status'] in ('WIN', 'LOSS')]; c = [p['clv'] for p in G if p.get('clv') is not None]
    D['record'] = dict(w=sum(p['status'] == 'WIN' for p in G), l=sum(p['status'] == 'LOSS' for p in G), n=len(G), units=round(sum(p['pnl'] for p in G), 2), clv=round(sum(c) / len(c), 4) if c else None, clv_n=len(c), beat=round(sum(x > 0 for x in c) / len(c), 3) if c else None); return n
def injuries():
    j = json.loads(get('https://site.api.espn.com/apis/site/v2/sports/hockey/nhl/injuries')[0]); S = {fold(i['athlete']['displayName']) for t in j['injuries'] for i in t['injuries']}
    if len(S) < 10: raise ValueError('injury list looks empty')
    return S
def main(mode):
    n = dt.datetime.now(dt.timezone.utc); now, today = n.strftime('%Y-%m-%dT%H:%MZ'), n.astimezone(ET).strftime('%Y-%m-%d')
    D = L(LF, dict(schema='nhl_sog_v1', note='Paper only. Never bets or alerts.', picks=[], obs=[], looks={}, credits={}, compare=dict(n=0, market=0., model=0.), record={}))
    if mode == 'daily':
        y = n.year if n.month >= 9 else n.year - 1; R = []
        for s in (y - 1, y): X = rows_from(get(f'https://peter-tanner.com/moneypuck/downloads/seasonPlayersSummary/skaters/{s}.zip', 300)[0], s); print(s, len(X), 'skater games'); R += X
        g = grade(D, [r for r in R if r['y'] == y], today); T = ratings(build(R), y, now); json.dump(T, open(RF, 'w'), separators=(',', ':')); D['looks'] = {k: v for k, v in D['looks'].items() if v >= str(n - dt.timedelta(3))[:10]}
        D['picks'] = [p for p in D['picks'] if p['status'] == 'OPEN'] + sorted((p for p in D['picks'] if p['status'] != 'OPEN'), key=lambda p: p['commence_time'])[-600:]; print('graded', g, '| ratings', len(T['players']), 'players through', T['through'], 'drift', T['adj'], '| record', D['record'])
    else:
        RT = L(RF, None); key = os.environ.get('ODDS_API_KEY'); off = L('auto/notify.json', {}).get('odds_api') == 'off'
        if not RT or not key or off: print('no ratings, no key, or odds switched off'); return
        if (n - dt.datetime.fromisoformat(RT['at'].replace('Z', '+00:00'))).total_seconds() > 40 * 3600: print('ratings are over 40 hours old: no picks'); return
        api = 'https://api.the-odds-api.com/v4/sports/icehockey_nhl/events'; b, hd = get(f'{api}?apiKey={key}'); left = float(hd.get('x-requests-remaining') or 0); used = D['credits'].get(today, 0); inj = None; mins = lambda e: (dt.datetime.fromisoformat(e['commence_time'].replace('Z', '+00:00')) - n).total_seconds() / 60
        for e in json.loads(b):
            m, P = mins(e), [p for p in D['picks'] if p['event'] == e['id'] and p['status'] == 'OPEN' and not p.get('closed')]; first = 75 < m <= 200 and e['id'] not in D['looks']; last = 3 < m <= 75 and P
            if not first and not last: continue
            if left - 1 < FLOOR or used >= DAYCAP: print('credit limit reached:', left, 'left,', used, 'used today'); break
            if first and inj is None:
                try: inj = injuries()
                except Exception as x: print('injury list not readable, so no new picks this time:', type(x).__name__); inj = False
            if first and inj is False: continue
            r, hd = get(f"{api}/{e['id']}/odds?" + urllib.parse.urlencode(dict(apiKey=key, bookmakers=','.join(BOOKS), markets='player_shots_on_goal', oddsFormat='american'))); left = float(hd.get('x-requests-remaining') or 0); used += int(float(hd.get('x-requests-last') or 0)); ev = json.loads(r)
            if last: close(ev, P); print('close', e['away_team'], '@', e['home_team'], len(P)); continue
            if not board(ev): print('no shots prices yet', e['away_team'], '@', e['home_team']); continue
            N, O, s = look(ev, RT, inj, now); D['picks'] += N; D['obs'] += O; D['looks'][e['id']] = now; print(e['away_team'], '@', e['home_team'], round(m), 'min out |', len(N), 'picks |', len(O), 'players compared |', dict(s))
        D['credits'] = {**{k: v for k, v in D['credits'].items() if k >= str(n - dt.timedelta(40))[:10]}, today: used}; print('credits used today', used, 'left', left)
    D['updated_at'] = now; json.dump(D, open(LF, 'w'), indent=1)
if __name__ == '__main__':
    try: main(os.environ.get('MODE', 'scan'))
    except Exception as x: print('failed:', re.sub(r'apiKey=\w+', 'apiKey=***', repr(x))); raise SystemExit(1)
