# Offline tests for auto/line_watch.py and auto/ncaaw_absence.py (paper tests, Dec 23 2026)
import sys, os, json, tempfile, datetime as dt
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); sys.path.insert(0, R + '/auto'); import line_watch as L, ncaaw_absence as A
bad = 0
def ck(n, ok, x=''):
    global bad; bad += not ok; print('ok  ' if ok else 'FAIL', n, '' if ok else x)
t0 = dt.datetime(2026, 12, 29, 22, 0, tzinfo=dt.timezone.utc); m = lambda k: t0 + dt.timedelta(minutes=k)
g = lambda s, p=-110: [(1, '2026-12-30T00:30:00Z', 'Home U', 'Away U', {'draftkings': {'s': [s, p, p]}})]
D = dict(games={}, old=[], log=[])
L.step(D, 'W', [], t0, None); L.step(D, 'W', g(-10.5), m(1), t0); y = D['games']['W1']['bk']['draftkings']['s']; ck('caught when we looked just before', y['caught'])
E = dict(games={}, old=[], log=[]); L.step(E, 'W', g(-10.5), m(1), None); ck('already up at first look is not caught', not E['games']['W1']['bk']['draftkings']['s']['caught'])
L.picks(D, lambda x: -14.0); ck('no pick before the 5-minute recheck', 'pick' not in D['games']['W1'])
L.step(D, 'W', g(-10.5), m(7), m(6)); L.picks(D, lambda x: -14.0); p = D['games']['W1'].get('pick'); ck('favorite 3.5 points short is picked', p and p['s'] == 1 and p['line'] == -10.5 and p['e'] == 3.5, p)
L.step(D, 'W', g(-13.5), m(20), m(19)); ck('first move timed', y['ch'] == 19.0 and y['cur'][0] == -13.5, y)
D['games']['W1'].update(eid='9'); L.grade(D, {'games': {'9': {'score': [80, 60]}}}); L.summary(D, m(60)); ck('graded: win, 3 points gained', D['record']['w'] == 1 and D['record']['move'] == 3.0, D['record'])
L.summary(D, m(60 * 24 * 6)); ck('old games rolled up, record kept', not D['games'] and D['record']['n'] == 1 and len(D['log']) == 1, D['record'])
F = dict(games={}, old=[], log=[]); L.step(F, 'W', [], t0, None); L.step(F, 'W', g(-10.5), m(1), t0); L.step(F, 'W', g(-12.5), m(7), m(6)); L.picks(F, lambda x: -14.0); ck('number gone within 5 minutes = no pick', 'pick' not in F['games']['W1'])
F['games']['W1']['fair'] = -14.0; L.opened(F); L.opened(F); q = F['openers']; ck('vanished opener still logged once, marked gone', len(q) == 1 and q[0]['held'] is False and q[0]['e'] == 3.5 and q[0]['last'] == -12.5, q)
U = dict(games={}, old=[], log=[]); L.step(U, 'W', [], t0, None); L.step(U, 'W', g(-10.5), m(1), t0); L.step(U, 'W', g(-10.5), m(7), m(6)); L.picks(U, lambda x: -6.0); p = U['games']['W1'].get('pick'); ck('underdog side works', p and p['s'] == -1 and p['line'] == 10.5 and p['e'] == 4.5, p)
an = {'markets': {'68': {'event': {'spread': [dict(side='home', value=-3.5, odds=-110), dict(side='away', value=3.5, odds=-110), dict(side='home', value=-7.5, odds=200, is_alt_market=True)], 'total': [dict(side='over', value=130, odds=-105, is_live=True), dict(side='under', value=130, odds=-115)]}}}}
ck('main lines only, no live or alternate', L.lines(an) == {'draftkings': {'s': [-3.5, -110, -110]}}, L.lines(an))
# absence
os.chdir(tempfile.mkdtemp()); now = dt.datetime.now(dt.timezone.utc); z = lambda h: (now + dt.timedelta(hours=h)).strftime('%Y-%m-%dT%H:%MZ')
nm = ['Star One'] + ['P%d Q' % i for i in range(8)]
def bx(out=()): return {'boxscore': {'players': [{'team': {'id': t}, 'statistics': [{'labels': ['MIN', 'FG', '3PT', 'FT', 'REB', 'AST', 'TO', 'STL', 'BLK', 'PTS'], 'athletes': [{'athlete': {'displayName': n + t}, 'stats': (['0', '0-0', '0-0', '0-0', '0', '0', '0', '0', '0', '0'] if n + t in out else ['30' if i == 0 else '22', '9-15' if i == 0 else '2-6', '0-0', '4-4', '8', '3', '2', '1', '1', '22' if i == 0 else '5'])} for i, n in enumerate(nm)]}]} for t in ('1', '2')]}}
SUM = {str(i): bx() for i in range(3)}
def fake(u):
    if 'schedule' in u: return {'events': [{'date': z(-24 * (4 - i)), 'id': str(i), 'competitions': [{'status': {'type': {'completed': True}}}]} for i in range(3)]}
    return SUM.get(u.split('event=')[1])
A.J = fake; day = (now - dt.timedelta(hours=5)).strftime('%b %d').replace(' 0', ' ')
def model(news, score=None, t=5):
    x = dict(t=z(t), h='Home U', a='Away U', hid='1', aid='2', bk={'draftkings': dict(hist=[[z(-30), -6.5, -110, -110]], cur=-6.5), 'fanduel': dict(hist=[[z(-30), -7.5, -108, -112]], cur=-7.5)})
    if score: x['score'] = score
    json.dump(dict(games={'77': x}, news={'1': dict(items=news)}), open('ncaaw_model.json', 'w'))
one = lambda says, at=day: [dict(who='Star One1', says=says, src='paper.com', url='https://paper.com/x', at=at)]
rd = lambda: json.load(open('ncaaw_absence.json'))
model(one('Star One1 returned from injury and will not miss time')); A.main(); d = rd(); ck('star found', list(d['watch']['77']['hid_stars']) == ['Star One1'], d['watch']); ck('"returned from" is not an out flag', not d['watch']['77']['flag'])
model(one('Star One1 will miss Sunday', (now - dt.timedelta(days=30)).strftime('%b %d'))); A.main(); ck('old story ignored', not rd()['watch']['77']['flag'])
model(one('Star One1 is ruled out with a knee injury')); A.main(); A.main(); d = rd(); p = d['picks']; ck('one pick, other side, best number', len(p) == 1 and p[0]['s'] == -1 and p[0]['line'] == 7.5 and p[0]['b'] == 'fanduel', p)
SUM['77'] = bx({'Star One1'}); d['watch']['77']['t'] = z(-4); json.dump(d, open('ncaaw_absence.json', 'w')); model([], [70, 68], -4); A.main(); d = rd()
ck('graded and logged as really out', d['record']['w'] == 1 and d['record']['n'] == 1 and d['hindsight']['stars_out'] == 1 and d['hindsight']['flagged_before_tip'] == 1 and d['sat'][0]['cover'] == 4.5, (d['record'], d['sat']))
print('FAILED', bad); sys.exit(bool(bad))
