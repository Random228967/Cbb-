# IR1 step 1 (Dec 31 2026): which games had a rotation player changed to Out on the official NBA report, and when -> auto/inj_props_events.json (public data). Usage: python3 research/model_study/inj_props_events.py [/tmp/od]
import sys, json, glob, os, re, unicodedata, collections, datetime as dt
from zoneinfo import ZoneInfo
ROOT = sys.argv[1] if len(sys.argv) > 1 else '/tmp/od'; NY = ZoneInfo('America/New_York')
def cn(x):
    x = unicodedata.normalize('NFD', x).encode('ascii', 'ignore').decode().lower(); x = re.sub(r"[.'’]", '', x); x = re.sub(r'\b(jr|sr|ii|iii|iv)\b', '', x); return re.sub(r'[^a-z]+', ' ', x).strip()
TM = dict(ATL='Hawks', BOS='Celtics', BKN='Nets', BRK='Nets', CHA='Hornets', CHI='Bulls', CLE='Cavaliers', DAL='Mavericks', DEN='Nuggets', DET='Pistons', GSW='Warriors', HOU='Rockets', IND='Pacers', LAC='Clippers', LAL='Lakers', MEM='Grizzlies', MIA='Heat', MIL='Bucks', MIN='Timberwolves', NOR='Pelicans', NOP='Pelicans', NYK='Knicks', OKC='Thunder', ORL='Magic', PHI='76ers', PHO='Suns', PHX='Suns', POR='Trail Blazers', SAC='Kings', SAS='Spurs', TOR='Raptors', UTA='Jazz', UTH='Jazz', WAS='Wizards')
fp = {}
for f in sorted(glob.glob(f'{ROOT}/papi_props/fp/*.json')): fp[os.path.basename(f)[:10]] = {cn(p[0]): (p[1], p[6]) for p in json.load(open(f))['p']}
fx = {f[0]: f for L in json.load(open(f'{ROOT}/papi_props/catalog.json'))['fx'].values() for f in L if f[5] == 2}
day = lambda t: dt.datetime.fromisoformat(t.replace('Z', '+00:00')).astimezone(NY)
bd = collections.defaultdict(list); [bd[day(f[1]).date().isoformat()].append(f) for f in fx.values()]
E, why = [], collections.Counter()
for f in sorted(glob.glob(f'{ROOT}/inj_hist/*.json')):
    d = os.path.basename(f)[:10]; seen = set()
    for m, p, a, b in json.load(open(f))['ch']:
        n = cn(p)
        if b != 'Out' or a in (None, 'Out') or n in seen: continue
        seen.add(n); days = [x for x in sorted(fp) if x <= d and x >= (dt.date.fromisoformat(d) - dt.timedelta(12)).isoformat()]
        H = [fp[x][n] for x in days if n in fp[x] and fp[x][n][1]][-5:]
        if not H: why['no projection'] += 1; continue
        if max(h[1] for h in H) < 24: why['under 24 min'] += 1; continue
        tm = TM.get(H[-1][0]); G = [g for g in bd[d] if tm and (g[3].endswith(tm) or g[4].endswith(tm))]
        if len(G) != 1: why['no game ' + str(H[-1][0]) if not tm else 'no game'] += 1; continue
        at = dt.datetime.fromisoformat(d).replace(tzinfo=NY) + dt.timedelta(minutes=m); left = (day(G[0][1]) - at).total_seconds() / 60
        if not 10 <= left <= 600: why['time'] += 1; continue
        E.append(dict(fx=G[0][0], tip=G[0][1], team=tm, player=p, was=a, min=max(h[1] for h in H), t=at.astimezone(dt.timezone.utc).isoformat().replace('+00:00', 'Z'), left=round(left)))
print(len(E), 'events', len({e['fx'] for e in E}), 'games', dict(why), collections.Counter(e['was'] for e in E), collections.Counter(e['tip'][:7] for e in E))
json.dump(E, open('auto/inj_props_events.json', 'w'))
