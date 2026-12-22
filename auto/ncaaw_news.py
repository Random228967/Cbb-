# Local news for the women's paper model (Dec 22 2026, user request): student newspapers + local sites, free. Polite: robots.txt obeyed, cached, few requests, no paywall workarounds.
# A story is kept only if a sentence (or headline) names a player on that women's roster next to an injury / availability word, or names a regular who has stopped playing.
import json, re, time, html, urllib.request, urllib.parse, urllib.robotparser, email.utils, datetime as dt, unicodedata, collections
import xml.etree.ElementTree as ET
from concurrent.futures import ThreadPoolExecutor
UA = 'Mozilla/5.0 (compatible; DeepEdgeResearch/1.0; personal project)'
PAPERS = {k: v.split() for k, v in (l.split(': ') for l in """Illinois: dailyillini.com
Purdue: purdueexponent.org
Texas A&M: thebatt.com
California: dailycal.org
Creighton: creightonian.com
Butler: thebutlercollegian.com
Miami: themiamihurricane.com
Boston College: bcheights.com bcgavel.com
Old Dominion: maceandcrown.com
Western Michigan: wmuwesternherald.com
Florida: alligator.org
Florida A&M: thefamuanonline.com
Wake Forest: wfuogb.com
Virginia: cavalierdaily.com
Stony Brook: sbstatesman.com
Southern Utah: suunews.net
Prairie View A&M: pvpanther.com
Texas: thedailytexan.com
Oklahoma: oudaily.com
LSU: lsureveille.com
South Carolina: dailygamecock.com
Tennessee: utdailybeacon.com
Kentucky: kykernel.com
Vanderbilt: vanderbilthustler.com
Alabama: thecrimsonwhite.com
Auburn: theauburnplainsman.com
Georgia: redandblack.com
Ole Miss: thedmonline.com
Mississippi State: reflector-online.com
Arkansas: uatrav.com
Missouri: themaneater.com columbiamissourian.com
Michigan: michigandaily.com
Michigan State: statenews.com
Ohio State: thelantern.com
Iowa: dailyiowan.com
Indiana: idsnews.com
Maryland: dbknews.com
Minnesota: mndaily.com
Nebraska: dailynebraskan.com
Northwestern: dailynorthwestern.com
Penn State: psucollegian.com
Rutgers: dailytargum.com
Wisconsin: badgerherald.com dailycardinal.com
UCLA: dailybruin.com
USC: dailytrojan.com
Oregon: dailyemerald.com
Washington: dailyuw.com
Baylor: baylorlariat.com
TCU: tcu360.com
Texas Tech: dailytoreador.com
Kansas: kansan.com
Kansas State: kstatecollegian.com
Iowa State: iowastatedaily.com
Oklahoma State: ocolly.com
West Virginia: thedaonline.com
BYU: universe.byu.edu
Utah: dailyutahchronicle.com
Arizona: wildcat.arizona.edu
Arizona State: statepress.com
Colorado: cuindependent.com
Cincinnati: newsrecord.org
Houston: thedailycougar.com
Duke: dukechronicle.com
North Carolina: dailytarheel.com
NC State: technicianonline.com
Notre Dame: ndsmcobserver.com
Louisville: louisvillecardinal.com
Virginia Tech: collegiatetimes.com
Clemson: thetigernews.com
Georgia Tech: nique.net
Syracuse: dailyorange.com
Pittsburgh: pittnews.com
Stanford: stanforddaily.com
SMU: smudailycampus.com
UConn: dailycampus.com
Villanova: villanovan.com
Marquette: marquettewire.org
St. John's: torchonline.com
Providence: thecowl.com
Georgetown: thehoya.com
Seton Hall: thesetonian.com
DePaul: depauliaonline.com
Xavier: xaviernewswire.com
Gonzaga: gonzagabulletin.com
Princeton: dailyprincetonian.com
Columbia: columbiaspectator.com
Harvard: thecrimson.com
South Florida: usforacle.com
Rice: ricethresher.org
Dayton: flyernews.com
South Dakota State: sdsucollegian.com
Colorado State: collegian.com""".split('\n'))}
BIG = re.compile(r'(espn|nytimes|si\.com|yahoo|on3|cbssports|foxsports|247sports|usatoday|sportingnews|bleacherreport|msn|apnews|ncaa\.(com|org)|nbcsports|google|youtube|facebook|fansided|gamblingsites|covers|rotowire|ticket|wikipedia|si\.|sec(sports)?\.com|bigten|bigeast|theacc|big12|maxpreps|swishappeal|justwomenssports|highposthoops|usab\.com|wnba)', re.I)
WORD = re.compile(r"\b(injur\w*|sidelined|suspend\w*|suspension|dismiss\w*|ruled out|surgery|ineligible|illness|ill|torn|tore|acl|mcl|achilles|concussion|knee|ankle|foot|shoulder|wrist|questionable|doubtful|game-time decision|did not play|didn't play|did not dress|missed (the|her|two|three|four|both|last)|out (for|indefinitely|with)|will miss|walking boot|crutches|day-to-day|return(s|ed|ing)? (from|to the lineup|to action)|transfer portal|left the (team|program)|unavailable|without (its|their|the|leading|starting))\b", re.I)
TEMPL = ["https://{d}/?s=women%27s+basketball&feed=rss2", "https://{d}/search/?f=rss&q=women%27s+basketball&l=12&s=start_time&sd=desc", "https://{d}/category/sports/feed/", "https://{d}/plugin/feeds/sports.xml", "https://{d}/feed/"]
fold = lambda s: unicodedata.normalize('NFD', html.unescape(s or '')).encode('ascii', 'ignore').decode()
now = lambda: dt.datetime.now(dt.timezone.utc)
RB = {}
def allowed(u):
    p = urllib.parse.urlsplit(u); b = f'{p.scheme}://{p.netloc}'
    if b not in RB:
        r = urllib.robotparser.RobotFileParser()
        try:
            with urllib.request.urlopen(urllib.request.Request(b + '/robots.txt', headers={'User-Agent': UA}), timeout=8) as f: r.parse(f.read(200000).decode('utf8', 'ignore').splitlines())
        except urllib.error.HTTPError as e: r.allow_all = e.code == 404 or e.code == 410; r.disallow_all = not r.allow_all
        except Exception: r.disallow_all = True
        RB[b] = r
    try: return RB[b].can_fetch(UA, u)
    except Exception: return False
def get(u, robots=True, n=900000):
    if robots and not allowed(u): return None
    try:
        with urllib.request.urlopen(urllib.request.Request(u, headers={'User-Agent': UA, 'Accept': '*/*'}), timeout=12) as r: return r.read(n)
    except Exception: return None
def rss(b):
    try: X = ET.fromstring(b)
    except Exception: return None
    o = []
    for i in X.iter('item'):
        try: at = email.utils.parsedate_to_datetime(i.findtext('pubDate') or ''); at = at if at.tzinfo else at.replace(tzinfo=dt.timezone.utc)
        except Exception: at = None
        s = i.find('source'); body = i.findtext('{http://purl.org/rss/1.0/modules/content/}encoded') or i.findtext('description') or ''
        o.append(dict(t=fold(i.findtext('title')), u=(i.findtext('link') or '').strip(), at=at, src=s.get('url') if s is not None else None, body=body))
    return o
clean = lambda h: re.sub(r'\s+', ' ', fold(re.sub(r'<[^>]+>', ' ', re.sub(r'(?is)<(script|style|nav|footer|aside|header)[^>]*>.*?</\1>', ' ', h or '')))).strip()
def gnews(q):
    b = get('https://news.google.com/rss/search?hl=en-US&gl=US&ceid=US:en&q=' + urllib.parse.quote(q), robots=False)
    return rss(b) if b else None
def names(roster):   # full name, plus last name when it is unusual enough
    o = []
    for r in roster:
        f = fold(r); p = f.split()
        if len(p) >= 2: o.append((f, re.compile(r'\b' + re.escape(f) + r'\b', re.I), re.compile(r'\b' + re.escape(p[-1]) + r'\b')))
    return o
def scan(team, item, text, N, miss, women):
    # returns the best sentence naming a rostered player with an availability word
    best = None
    if not women: return None
    full = {n for n, rx, _ in N if rx.search(item['t'] + ' ' + text)}
    if not full: return None
    for s in [item['t']] + re.split(r'(?<=[.!?])\s+(?=[A-Z"\'])', text):
        if not 20 <= len(s) <= 420 or not WORD.search(s): continue
        for n, rx, last in N:
            if n in full and (rx.search(s) or last.search(s)):
                sc = 2 + (n in miss) * 3 + bool(re.search(r'injur|ruled out|surgery|sidelined|acl|suspend|will miss|indefinitely', s, re.I))
                if best is None or sc > best[0]: best = (sc, n, s.strip()[:220])
    return best
def discover(name, S):   # which local sites cover this team? learned from Google News source tags, refreshed weekly
    c = collections.Counter(); G = gnews(f'"{name}" "women\'s basketball" when:30d')
    for i in G or []:
        d = re.sub(r'^www\.', '', urllib.parse.urlsplit(i['src'] or '').netloc)
        if d and not BIG.search(d) and fold(name).lower() in i['t'].lower(): c[d] += 1
    return G is not None, [d for d, n in c.most_common(4) if n >= 2]   # one story = usually an opponent's site
def feed(d, S):
    F = S['feeds']; order = [F[d]] if F.get(d) in TEMPL else ([] if F.get(d) and F[d].startswith('none') and F[d][4:] > (now() - dt.timedelta(days=5)).strftime('%Y%m%d') else TEMPL)
    for t in order:
        for host in ('www.' + d, d) if d.count('.') == 1 else (d,):
            I = rss(get(t.format(d=host)) or b'')
            if I: F[d] = t; return I
    if order: F[d] = 'none' + now().strftime('%Y%m%d')
    return []
def team(a):
    tid, name, roster, miss, S = a; out = {}; N = names(roster); miss = {fold(m) for m in miss}; st = dict(feeds=0, read=0)
    old = S['teams'].get(tid)
    if not old or old['at'] < (now() - dt.timedelta(days=7)).strftime('%Y%m%d'):
        ok, ds = discover(name, S)
        if ok: S['teams'][tid] = old = dict(name=name, at=now().strftime('%Y%m%d'), local=ds)
    dom = list(dict.fromkeys(PAPERS.get(name, []) + ((old or {}).get('local') or [])))[:5]
    for d in dom:
        I = feed(d, S); st['feeds'] += bool(I); k = 0
        for i in I:
            if i['at'] and (now() - i['at']).days > (30 if miss else 12) or not i['u'].startswith('http'): continue
            head = i['t'] + ' ' + clean(i['body'])[:4000]; wom = bool(re.search(r"women|wbb|lady|\bher\b|\bshe\b", head + ' ' + i['u'], re.I))
            if not wom and not any(rx.search(head) for _, rx, _ in N): continue
            if re.search(r'football|baseball|softball|volleyball|soccer|hockey|lacrosse|wrestl|gymnast|swim|tennis|track', i['t'] + i['u'], re.I): continue
            if k >= 5: break
            k += 1; page = get(i['u']); st['read'] += page is not None; time.sleep(.4)
            txt = clean((page or b'').decode('utf8', 'ignore'))[:30000] or head
            r = scan(name, i, txt, N, miss, bool(re.search(r"women|\bher\b|\bshe\b", txt, re.I)))
            if r: out[i['u']] = (r[0], r[1], r[2], i['t'][:140], i['u'], d, i['at'].strftime('%b %d').replace(' 0', ' ') if i['at'] else '')
    for m in sorted(miss)[:2]:   # a regular who stopped playing: any story with her name in the headline
        for i in (gnews(f'"{m}" basketball when:30d') or [])[:12]:
            if m.lower() in i['t'].lower() and i['u'].startswith('https://news.google.com/') and (WORD.search(i['t']) or (i['at'] and (now() - i['at']).days <= 8)):
                d = re.sub(r'^www\.', '', urllib.parse.urlsplit(i['src'] or '').netloc); out[i['u']] = (4 + 2 * bool(WORD.search(i['t'])), m, i['t'][:220], i['t'][:140], i['u'], d, i['at'].strftime('%b %d').replace(' 0', ' ') if i['at'] else '')
        time.sleep(.6)
    items = sorted(out.values(), key=lambda x: -x[0]); seen = set(); keep = []
    for x in items:
        if (x[1], x[2][:50]) in seen: continue
        seen.add((x[1], x[2][:50])); keep.append(dict(who=x[1], says=x[2], title=x[3], url=x[4], src=x[5], at=x[6]))
    return tid, keep[:3], dict(st, sites=dom)
def run(T, cache, path='ncaaw_sources.json', hours=3, budget=330):
    try: S = json.load(open(path))
    except Exception: S = {}
    S.setdefault('teams', {}); S.setdefault('feeds', {})
    if S.get('v') != 2: S['teams'] = {}; S['v'] = 2
     t0 = time.time(); iso = now().strftime('%Y-%m-%dT%H:%MZ'); todo = []
    for tid, (name, roster, miss) in T.items():
        c = cache.get(tid)
        if not c or 'st' not in c or sorted(c.get('miss', [])) != sorted(miss) or (now() - dt.datetime.fromisoformat(c['at'].replace('Z', '+00:00'))).total_seconds() > hours * 3600: todo.append((tid, name, roster, miss, S))
    todo.sort(key=lambda a: not a[3])
    ex = ThreadPoolExecutor(6); fs = [(a, ex.submit(team, a)) for a in todo]
    for a, f in fs:
        try: tid, items, st = f.result(timeout=max(1, budget - (time.time() - t0)))
        except Exception as e: print('news', a[1], 'skipped', type(e).__name__, str(e)[:80]); f.cancel(); continue
        cache[tid] = dict(at=iso, items=items, miss=a[3], st=st); print('NEWS', a[1], st, '|', [(i['who'], i['says'][:110], i['src']) for i in items])
    ex.shutdown(wait=False, cancel_futures=True)
    json.dump(S, open(path, 'w'), indent=0, sort_keys=True); return cache
