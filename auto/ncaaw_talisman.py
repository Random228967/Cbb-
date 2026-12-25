# Free collector (Dec 23 2026, test-only): Talisman Red's public women's college game predictions (talismanred.com/ratings/whoops/predictions.shtml;
# the site says "help yourself, just give credit"). Saves each game's FIRST-seen and LATEST prediction with timestamps -> research/ncaaw/talisman.json,
# so the W2 paper test can later compare an independent rating with our model and DraftKings' open/close. Never bets, never alerts.
import json, re, os, urllib.request, datetime as dt, html
OUT = 'research/ncaaw/talisman.json'
now = dt.datetime.now(dt.timezone.utc).strftime('%Y-%m-%dT%H:%MZ')
if os.path.exists(OUT):   # Dec 24 fix: the workflow calls this every run; fetch only when the last good fetch is 5.5+ h old (the old "minute < 30 of every 6th hour" test missed most slots because GitHub starts jobs late)
    try: last = json.load(open(OUT)).get('fetched')
    except Exception: last = None
    if last and (dt.datetime.now(dt.timezone.utc) - dt.datetime.strptime(last, '%Y-%m-%dT%H:%MZ').replace(tzinfo=dt.timezone.utc)).total_seconds() < 5.5 * 3600: print('talisman: last fetch', last, '-> not due'); raise SystemExit(0)
try:
    req = urllib.request.Request('https://talismanred.com/ratings/whoops/predictions.shtml', headers={'User-Agent': 'Mozilla/5.0 (research; credit: Talisman Red)'})
    txt = html.unescape(re.sub(r'<[^>]+>', ' ', urllib.request.urlopen(req, timeout=30).read().decode('utf-8', 'replace')))
except Exception as e:
    print('talisman fetch failed:', e); raise SystemExit(0)
D = json.load(open(OUT)) if os.path.exists(OUT) else {'note': 'Talisman Red predictions (credit: talismanred.com). key = date|away|home; v = [total, home margin]; first/last seen.', 'games': {}}
n = 0
# Dec 25 fix: the page keeps games up after they are played and re-rates them with the result in. Save a prediction only before 11 AM ET on game day (before any tip-off).
_et = dt.datetime.now(__import__('zoneinfo').ZoneInfo('America/New_York')); _min = (_et + dt.timedelta(days=1 if _et.hour >= 11 else 0)).strftime('%Y%m%d')
for m in re.finditer(r'(\d{2}-[A-Z][a-z]{2}-\d{2})\s+(.+?)\s{2,}(.+?)\s{2,}(\d+\.\d)\s+(HOME|AWAY) by\s+(-?\d+\.\d+)', txt):
    d, a, h, tot, side, mg = m.groups()
    mg = float(mg); mg = abs(mg) if side == 'HOME' else -abs(mg)   # home margin (+ = home wins)
    k = f'{dt.datetime.strptime(d, "%d-%b-%y").strftime("%Y%m%d")}|{a.strip()}|{h.strip()}'
    if k[:8] < _min: continue
    g = D['games'].setdefault(k, {'first': [now, float(tot), mg]})
    g['last'] = [now, float(tot), mg]; n += 1
D['fetched'] = now
json.dump(D, open(OUT, 'w'), separators=(',', ':'))
print('talisman rows', n, 'stored games', len(D['games']))
