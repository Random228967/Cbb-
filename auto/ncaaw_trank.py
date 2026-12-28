# PAPER TEST ONLY (Dec 25 2026, user yes): our T-Rank-STYLE women's rating beside the first women's model (W2, ncaaw_model.py). Never bets, never alerts, 0 Odds API credits.
# Rating: opponent-adjusted offense, defense and pace from box scores (sportsdataverse, CC-BY-4.0). FROZEN: prior .8 / 4 games, home 1.4%, 40-day recency, monthly scale. Nothing is taken from barttorvik.com (it blocks bots).
#   Backtest TR1 (research/model_study/FINDINGS.md, Dec 25). Injuries are NOT in the number.
# Lines come from the saved files of the two running jobs (line_watch_full.json, ncaaw_model.json), so both models are judged on the same games and prices.
# PRE-REGISTERED Dec 25, before any graded game:
#  MAIN 'open'   : the first DraftKings/FanDuel spread the watcher truly caught, 3+ points better than our number, same number (or better) still there 5+ minutes later. Our number must be SAVED BEFORE that line appeared.
#                  READ at 100 graded: PASS = > 52.4% wins AND average move toward us > the average move toward the favorite in ALL games whose first line was caught (difference: 90% range above 0).
#                  DEAD at 50 if that difference is <= 0. (Corrected Dec 25 before any game: 'same games' would compare favorite picks with themselves.)
#  'blend'       : same rule, number = plain average of this rating, Warren Nolan Elo (points per Elo point fitted once on games to Dec 23, then frozen) and Talisman Red; all three needed. Second look only.
#  'morning'     : same moment and prices as W2's main record (game-day morning, best of DraftKings/FanDuel, 3+ points). Second look only, for a side-by-side with W2.
#  No changes before the reads. Warren Nolan's page is read at most once a day; only each game's converted margin is saved, never his table.
import json, csv, io, os, re, math, sys, html, unicodedata, urllib.request, datetime as dt
import numpy as np
from zoneinfo import ZoneInfo
F = 'ncaaw_trank.json'; P = json.load(open('research/ncaaw/tr_prior_2027.json')); MS = json.load(open('research/ncaaw/tr_month_scale.json')); NY = ZoneInfo('America/New_York')
load = lambda f, d: json.load(open(f)) if os.path.exists(f) else d
D = load(F, dict(schema='ncaaw_trank_v1', note='PAPER TEST ONLY: our T-Rank-style women\'s rating vs DraftKings and FanDuel spreads. Never bets, never alerts. Injuries are not in the number.', R={}, neu=P['neu'], neu_through=P['neu_through'], games={}, old=[]))
now = dt.datetime.now(dt.timezone.utc); iso = now.strftime('%Y-%m-%dT%H:%M:%SZ'); et = now.astimezone(NY); when = lambda t: dt.datetime.fromisoformat(t.replace('Z', '+00:00'))
def get(u, n=3, to=60):
    for a in range(n):
        try:
            with urllib.request.urlopen(urllib.request.Request(u, headers={'User-Agent': 'Mozilla/5.0 (personal research)'}), timeout=to) as r: return r.read()
        except Exception as e: err = e
    print('fetch failed', u[:90], err); return None
def board(d):
    b = get(f'https://site.api.espn.com/apis/site/v2/sports/basketball/womens-college-basketball/scoreboard?dates={d}&groups=50&limit=500', to=20); o = []
    if b is None: return None
    for e in json.loads(b).get('events', []):
        c = e['competitions'][0]; s = {x['homeAway']: x for x in c['competitors']}
        if len(s) == 2: o.append(dict(id=e['id'], t=e['date'], pre=c['status']['type']['state'] == 'pre', done=bool(c['status']['type'].get('completed')), h=s['home']['team']['id'], a=s['away']['team']['id'], hn=s['home']['team'].get('location'), an=s['away']['team'].get('location'), hs=int(s['home'].get('score') or 0), as_=int(s['away'].get('score') or 0), nu=bool(c.get('neutralSite'))))
    return o
day = lambda d: d.strftime('%Y%m%d'); yest = day(et.date() - dt.timedelta(days=1))
# ---- 1) rating, once a day (tries again every 2 h until yesterday's box scores are in)
def rate():
    b = get('https://github.com/sportsdataverse/sportsdataverse-data/releases/download/espn_womens_college_basketball_team_boxscores/team_box_2027.csv', to=120)
    if b is None: return
    G = {}; ids = list(P['prior']); ix = {t: i for i, t in enumerate(ids)}
    for r in csv.DictReader(io.StringIO(b.decode('utf8'))): G.setdefault(r['game_id'], {})[r['team_home_away']] = r
    f = lambda r, k: float(r[k] or 0); X = []
    for g, s in G.items():
        if len(s) != 2 or s['home']['team_id'] not in ix or s['away']['team_id'] not in ix: continue
        ps = [f(s[k], 'field_goals_attempted') - f(s[k], 'offensive_rebounds') + f(s[k], 'total_turnovers') + .475 * f(s[k], 'free_throws_attempted') for k in ('home', 'away')]; p = sum(ps) / 2
        if p < 30 or f(s['home'], 'team_score') + f(s['away'], 'team_score') == 0: continue
        X.append((dt.date.fromisoformat(s['home']['game_date'][:10]), int(g), ix[s['home']['team_id']], ix[s['away']['team_id']], f(s['home'], 'team_score'), f(s['away'], 'team_score'), p))
    if len(X) < 2000: print('too few games in the box-score file', len(X)); return
    d = dt.datetime.strptime(D['neu_through'], '%Y%m%d').date() + dt.timedelta(days=1); neu = set(D['neu'])
    while day(d) <= yest:
        B = board(day(d))
        if B is None: break
        neu |= {int(g['id']) for g in B if g['nu']}; D['neu_through'] = day(d); d += dt.timedelta(days=1)
    D['neu'] = sorted(neu); last = max(x[0] for x in X); n = len(ids); h, a = (np.array([x[k] for x in X]) for k in (2, 3)); hp, ap, p = (np.array([x[k] for x in X]) for k in (4, 5, 6)); age = np.array([(last - x[0]).days for x in X]); w = np.clip(1 - .01 * (age - 40), .6, 1)
    H = np.where([x[1] in neu for x in X], 0, .014); eh, ea = 100 * hp / p, 100 * ap / p; m = np.average(np.r_[eh, ea], weights=np.r_[w, w]); mt = np.average(p, weights=w); Z = np.array([P['prior'][t] for t in ids]).T; G0 = 4; add = lambda i, v: np.bincount(i, v, n); W = add(h, w) + add(a, w) + G0; O, De, T = (z.copy() for z in Z)
    for _ in range(80):
        On = (add(h, w * eh / m / (1 + H) / De[a]) + add(a, w * ea / m / (1 - H) / De[h]) + G0 * Z[0]) / W; Dn = (add(h, w * ea / m / (1 - H) / O[a]) + add(a, w * eh / m / (1 + H) / O[h]) + G0 * Z[1]) / W; Tn = (add(h, w * p / mt / T[a]) + add(a, w * p / mt / T[h]) + G0 * Z[2]) / W
        O, De, T = .5 * (O + On), .5 * (De + Dn), .5 * (T + Tn); O /= O.mean(); De /= De.mean(); T /= T.mean()
    D['R'] = {t: [round(float(v[i]), 4) for v in (O, De, T)] for t, i in ix.items()}; D['m'], D['mt'] = round(float(m), 3), round(float(mt), 3); D['through'] = day(last); D['made'] = iso; D['n_games'] = len(X); print('rated', len(X), 'games through', D['through']); return X, ids
if D.get('through', '') < yest and (not D.get('tried') or (now - when(D['tried'])).total_seconds() > 2 * 3600): D['tried'] = iso; NEW = rate()
else: NEW = None
def margin(h, a, nu, date):
    if h not in D['R'] or a not in D['R']: return None
    (oh, dh, th), (oa, da, ta) = D['R'][h], D['R'][a]; raw = (oh * da - oa * dh) * D['m'] * th * ta * D['mt'] / 100; s, c, *_ = MS.get(str(date.month)) or MS['3']; return s * raw + (0 if nu else c)
# ---- 2) the two outside ratings (blend only)
def nm(x):
    x = unicodedata.normalize('NFD', html.unescape(x or '')).encode('ascii', 'ignore').decode().lower().replace('&', ' and ').replace("'", ''); x = re.sub(r'\bst\.?$|\bstate\b', 'state', x); x = re.sub(r'^st\.? |^saint ', 'saint ', x); return re.sub(r'\s+', ' ', re.sub(r'[^a-z0-9 ]', ' ', x)).strip()
AL = {'uconn': 'connecticut', 'ole miss': 'mississippi', 'uic': 'illinois chicago', 'umass': 'massachusetts', 'app state': 'appalachian state', 'sam houston': 'sam houston state', 'seattle u': 'seattle', 'american university': 'american', 'ualbany': 'albany', 'iu indianapolis': 'iu indy', 'omaha': 'nebraska omaha', 'south carolina upstate': 'usc upstate', 'florida international': 'fiu', 'long island university': 'liu', 'ul monroe': 'louisiana monroe', 'se louisiana': 'southeastern louisiana', 'grambling': 'grambling state', 'mcneese': 'mcneese state', 'nicholls': 'nicholls state', 'pennsylvania': 'penn', 'queens university': 'queens', 'california baptist': 'cal baptist', 'ut martin': 'tennessee martin', 'kansas city': 'umkc', 'lsu new orleans': 'new orleans', 'southern miss': 'southern mississippi', 'hawaii': 'hawaii', 'miami': 'miami fl', 'miami oh': 'miami ohio', 'central connecticut': 'central connecticut state', 'presbyterian': 'presbyterian college', 'saint marys': 'saint marys college', 'north carolina state': 'nc state', 'brigham young': 'byu', 'southern california': 'usc', 'louisiana state': 'lsu', 'texas christian': 'tcu', 'central florida': 'ucf', 'virginia commonwealth': 'vcu', 'nevada las vegas': 'unlv', 'southern methodist': 'smu', 'alabama birmingham': 'uab', 'texas san antonio': 'utsa', 'texas el paso': 'utep', 'loyola md': 'loyola maryland', 'loyola il': 'loyola chicago'}
MORE = {'fgcu': 'florida gulf coast', 'fau': 'florida atlantic', 'siue': 'siu edwardsville', 'uncw': 'unc wilmington', 'utrgv': 'ut rio grande valley', 'ulm': 'ul monroe', 'uncg': 'unc greensboro', 'uta': 'ut arlington', 'southeast missouri': 'southeast missouri state', 'detroit': 'detroit mercy', 'mount saint marys': 'mount st marys', 'seattle university': 'seattle u', 'long island': 'long island university'}   # Warren Nolan's short names -> ESPN's
def keys(x): k = nm(x); return {k, AL.get(k, k)} | {q for q, v in AL.items() if v == k}
NAMES = {}
for t, x in P['names'].items():
    for k in keys(x): NAMES.setdefault(k, t)
def tid(x): return next((NAMES[k] for k in keys(x) if k in NAMES), None) or next((NAMES[k] for k in keys(MORE.get(nm(x), '')) if k and k in NAMES), None)
ELO = {}
if D.get('through') and (D.get('elo_day') != day(et.date())) and et.hour >= 5:
    b = get('https://www.warrennolan.com/basketballw/2027/elo', n=1); D['elo_day'] = day(et.date())   # one read a day
    if b:
        miss = []
        for tr in re.findall(r'<tr.*?</tr>', b.decode('utf8', 'replace'), re.S):
            c = [re.sub(r'\s+', ' ', html.unescape(re.sub(r'<[^>]+>', ' ', x))).strip() for x in re.findall(r'<td.*?</td>', tr, re.S)]; v = next((float(x) for x in c if re.fullmatch(r'\d{3,4}\.\d+', x)), None); q = next((x for x in c if re.search(r'[A-Za-z]{2}', x)), None)
            if v is None or not q: continue
            t = tid(q)
            if t: ELO[t] = v
            else: miss.append(q)
        print('Warren Nolan teams matched', len(ELO), 'unmatched', miss)
        if len(ELO) >= 330 and not D.get('elo_k') and NEW:
            X, ids = NEW; A = [(ELO[ids[x[2]]] - ELO[ids[x[3]]], 0 if x[1] in set(D['neu']) else 1, x[4] - x[5]) for x in X if ids[x[2]] in ELO and ids[x[3]] in ELO]; A = np.array(A); k, c = np.linalg.lstsq(A[:, :2], A[:, 2], rcond=None)[0]; D['elo_k'], D['elo_home'], D['elo_fit'] = round(float(k), 5), round(float(c), 2), f'{len(A)} games through {D["through"]}, average miss {np.abs(A[:, 2] - A[:, :2] @ [k, c]).mean():.2f}'; print('Elo scale', D['elo_k'], D['elo_home'], D['elo_fit'])
TAL = {}
for k, g in (load('research/ncaaw/talisman.json', {}).get('games') or {}).items():
    d, a, h = k.split('|'); H, A = tid(h), tid(a)
    if H and A: TAL[d, H, A] = g['last']
# ---- 3) our number for every game in the next 3 days, saved with the time it was made
GM = D['games']
for k in range(3):
    dd = et.date() + dt.timedelta(days=k)
    for g in (board(day(dd)) or []) if D.get('R') else []:
        if not g['pre'] or when(g['t']) <= now: continue
        m = margin(g['h'], g['a'], g['nu'], dd)
        if m is None: continue
        x = GM.setdefault(g['id'], dict(num=[])); x.update(t=g['t'], h=g['hn'], a=g['an'], neutral=g['nu'], d=day(dd)); L = x['num'][-1] if x['num'] else None
        e = round((ELO[g['h']] - ELO[g['a']]) * D['elo_k'] + (0 if g['nu'] else D['elo_home']), 1) if D.get('elo_k') and g['h'] in ELO and g['a'] in ELO else (L[2] if L else None); q = TAL.get((day(dd), g['h'], g['a'])); q = round(q[2], 1) if q else (L[3] if L else None)
        v = [round(-m, 1), e, q, None if e is None or q is None else round(-(m + e + q) / 3, 1)]   # [our home spread, Elo margin, Talisman margin, blended home spread]
        if not L or L[1:] != [v[0], v[1], v[2], v[3]] : x['num'].append([iso] + v)
        x['through'] = D.get('through')
def numat(x, t, j):   # our number as it stood before time t
    o = [n for n in x['num'] if when(n[0]) <= when(t)]; return o[-1][j] if o and o[-1][j] is not None else None
# ---- 4) paper picks
LW = {g['eid']: g for g in load('line_watch_full.json', {}).get('games', {}).values() if g.get('lg') == 'W' and g.get('eid') and g.get('fair') is not None}; W2 = load('ncaaw_model.json', {}).get('games', {})
def best(c): c = [q for q in c if q['e'] >= 3]; return max(c, key=lambda q: q['e']) if c else None
for i, x in GM.items():
    lw = LW.get(i)
    if lw:
        S = {b: m['s'] for b, m in lw['bk'].items() if m.get('s')}; x['last'] = {**x.get('last', {}), **{b: y['cur'][0] for b, y in S.items()}}; c = [(1 if y['first'][0] > 0 else -1) * (y['cur'][0] - y['first'][0]) for y in S.values() if y.get('caught') and y['first'][0]]; x['last_fav'] = c[0] if c else None
        for nme, j in (('open', 1), ('blend', 4)):
            if nme in x: continue
            C = []
            for b, y in S.items():
                f = numat(x, y['t0'], j) if y.get('caught') and y.get('l5') is not None else None
                if f is None: continue
                for s in (1, -1):
                    line = s * y['first'][0]
                    if s * y['l5'][0] >= line: C.append(dict(s=s, line=line, price=y['first'][1 if s == 1 else 2], b=b, e=round(line - s * f, 1), at=y['t0'], fav=line < 0, fair=f))
            p = best(C)
            if p: x[nme] = p
    w = W2.get(i)
    if w and w.get('pickt') and w.get('ontime') and w.get('espn'):
        x['last_m'] = {b: v['cur'] for b, v in w['bk'].items() if 'cur' in v}; x['w2'] = w.get('fair'); c = []
        for v in w['bk'].values():
            h = [q for q in v.get('hist', []) if q[0] <= w['pickt']]
            if h and h[-1][1] and 'cur' in v: c.append((1 if h[-1][1] > 0 else -1) * (v['cur'] - h[-1][1]))
        x['last_m_fav'] = c[0] if c else None
        if 'morning' not in x and (f := numat(x, w['pickt'], 1)) is not None:
            C = []
            for b, v in w['bk'].items():
                h = [q for q in v.get('hist', []) if q[0] <= w['pickt']]
                if h:
                    for s in (1, -1): C.append(dict(s=s, line=s * h[-1][1], price=h[-1][2 if s == 1 else 3], b=b, e=round(s * h[-1][1] - s * f, 1), at=w['pickt'], fav=s * h[-1][1] < 0, fair=f))
            p = best(C)
            if p: x['morning'] = p
# ---- 5) results and records
for d in sorted({x['d'] for x in GM.values() if 'score' not in x and (now - when(x['t'])).total_seconds() > 2.5 * 3600}):
    for g in board(d) or []:
        if g['done'] and g['id'] in GM and g['hs'] + g['as_'] > 0: GM[g['id']]['score'] = [g['hs'], g['as_']]
def rec(k):
    R = [x for x in list(GM.values()) + D['old'] if k in x and 'score' in x]; w = l = 0; mv = []; last = 'last_m' if k == 'morning' else 'last'
    for x in R:
        p = x[k]; c = p['s'] * (x['score'][0] - x['score'][1]) + p['line']; w += c > 0; l += c < 0; z = x.get(last, {}).get(p['b'])
        if z is not None: mv.append(p['line'] - p['s'] * z)
    fa = [x[last + '_fav'] for x in list(GM.values()) + D['old'] if x.get(last + '_fav') is not None and 'score' in x]   # every lined game's move toward the favorite, picked or not
    r = lambda v: None if not v else round(sum(v) / len(v), 2); vr = lambda v: sum((q - sum(v) / len(v)) ** 2 for q in v) / (len(v) - 1) / len(v); g = sum(mv) / len(mv) - sum(fa) / len(fa) if mv and fa else None; b = 1.645 * (vr(mv) + vr(fa)) ** .5 if len(mv) > 1 and len(fa) > 1 else None
    return dict(w=w, l=l, n=w + l, move=r(mv), all_fav=r(fa), n_fav=len(fa), vs_fav=None if g is None else round(g, 2), vs_lo=None if b is None else round(g - b, 2), fav_picks=sum(x[k]['fav'] for x in R), open=sum(1 for x in GM.values() if k in x and 'score' not in x))
D['record'] = {k: rec(k) for k in ('open', 'blend', 'morning')}
R = [x for x in list(GM.values()) + D['old'] if x.get('w2') is not None and 'score' in x and x.get('num')]; D['miss'] = dict(n=len(R), ours=round(sum(abs(x['score'][0] - x['score'][1] + x['num'][-1][1]) for x in R) / len(R), 2), w2=round(sum(abs(x['score'][0] - x['score'][1] + x['w2']) for x in R) / len(R), 2)) if R else dict(n=0)
for i in [i for i, x in GM.items() if (now - when(x['t'])).days >= 6]:
    x = GM.pop(i)
    if 'score' in x and (any(k in x for k in ('open', 'blend', 'morning', 'w2')) or x.get('last_fav') is not None): D['old'].append(x)
D['stale'] = bool(D.get('through')) and (et.date() - dt.datetime.strptime(D['through'], '%Y%m%d').date()).days > 5 and any(x['d'] <= yest for x in GM.values()); D['updated_at'] = iso
json.dump(D, open(F, 'w'), separators=(',', ':')); print('games', len(GM), 'with blend', sum(x['num'][-1][4] is not None for x in GM.values()), 'record', D['record'], 'miss', D['miss'], 'stale', D['stale'])
