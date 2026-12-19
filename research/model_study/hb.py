# Build candidate bets from Odds API historical snapshots (Pinnacle + 9 US/offshore books) joined to final scores.
import json, glob, gzip, re, sys, datetime as dt
import numpy as np, pandas as pd

ROOT = '/tmp/od'
SL = {'basketball_ncaab': {'spreads': 0.033, 'totals': 0.026}, 'basketball_nba': {'spreads': 0.030, 'totals': 0.022}}
MAXD = 2.0
import os
TRIM = os.environ.get('TRIM', '1') == '1'   # default ON since Dec 19 (matches live scanner); TRIM=0 = pre-Dec-15 dataset
TARGET = ['draftkings', 'fanduel', 'fanatics', 'betmgm', 'williamhill_us', 'betrivers', 'espnbet']
SHARP = ['pinnacle', 'betonlineag', 'lowvig']
imp = lambda o: -o / (-o + 100) if o < 0 else 100 / (o + 100)
dec = lambda o: 1 + o / 100 if o > 0 else 1 + 100 / -o

ALIAS = [(r'^uc (riverside|irvine|davis|san diego|santa barbara)\b', r'cal \1'), (r'^(csu|cal st|cs) (fullerton|northridge|bakersfield|sacramento)\b', r'cs \2'),
         (r'^(wisc|wisconsin) (milwaukee|green bay)\b', r'\2'), (r'^east tenn st\b', 'east tennessee st'), (r'^nc (wilmington|greensboro|asheville)\b', r'unc \1'),
         (r'^arkansas little rock\b', 'little rock'), (r'^iu indianapolis\b', 'iu indy'), (r'^long island( university)?\b', 'liu'), (r'^illinois chicago\b', 'uic'),
         (r'^miami florida\b', 'miami fl'), (r'^miami ohio\b', 'miami oh'), (r'^umkc\b', 'kansas city'), (r'^nc st\b', 'north carolina st'), (r'^boston univ\b', 'boston u'), (r'^gw\b', 'george washington')]
def norm(x):
    n = str(x or '').lower(); n = re.sub(r'\(([a-z]{2})\)', r' \1 ', n); n = re.sub(r"['’.]", '', n).replace('&', ' and '); n = re.sub(r'[^a-z0-9 ]', ' ', n)
    n = re.sub(r'\b(saint|state|st)\b', 'st', n); n = re.sub(r'^se ', 'southeast ', n); n = re.sub(r'\s+', ' ', n).strip()
    for a, b in ALIAS: n = re.sub(a, b, n)
    return n
def hit(a, b):
    x, y = norm(a), norm(b)
    return len(x) >= 3 and len(y) >= 3 and (x == y or x.startswith(y + ' ') or y.startswith(x + ' '))

# ---- scores (SBR) ----
scores = {'basketball_ncaab': [], 'basketball_nba': []}
def addscore(lg, start, home, away, hs, as_, bk=None):
    if hs is None or as_ is None: return
    scores[lg].append((pd.Timestamp(start).tz_convert('UTC') if pd.Timestamp(start).tzinfo else pd.Timestamp(start, tz='UTC'), home, away, hs, as_, bk))
for f in glob.glob(f'{ROOT}/sbr/*.gz') + glob.glob(f'{ROOT}/sbr2/ncaa-basketball/*.gz') + glob.glob(f'{ROOT}/sbr2/nba-basketball/*.gz'):
    lg = 'basketball_nba' if 'nba-basketball' in f else 'basketball_ncaab'
    for l in gzip.open(f, 'rt'):
        g = json.loads(l)
        if g.get('status') == 'Final': addscore(lg, g['start'], g['home'], g['away'], g['hs'], g['as'], g.get('books'))
for l in (open('/tmp/scores_dec.jsonl') if __import__('os').path.exists('/tmp/scores_dec.jsonl') else []):
    g = json.loads(l); addscore('basketball_nba' if 'nba' in g['lg'] else 'basketball_ncaab', g['start'], g['home'], g['away'], g['hs'], g['as'])
sdf = {lg: pd.DataFrame(v, columns=['start', 'home', 'away', 'hs', 'as', 'bk']).drop_duplicates(['start', 'home', 'away']) for lg, v in scores.items()}
def find_score(lg, start, home, away):
    s = sdf[lg]; t = pd.Timestamp(start)
    near = s[(s.start - t).abs() <= pd.Timedelta(hours=12)]
    for h, a, x, y, bk in zip(near.home, near.away, near.hs, near['as'], near.bk):
        if hit(h, home) and hit(a, away): return x, y, bk, False
        if hit(h, away) and hit(a, home): return y, x, bk, True
    # same tip time and one team matches (other spelled differently): accept if unique
    close = s[(s.start - t).abs() <= pd.Timedelta(minutes=20)]
    tok = lambda v: norm(v).split(' ')[0]
    c = [(x, y, bk, False) for h, a, x, y, bk in zip(close.home, close.away, close.hs, close['as'], close.bk)
         if (hit(h, home) and tok(a) == tok(away)) or (hit(a, away) and tok(h) == tok(home)) or (hit(h, home) and hit(a, away))]
    if len(c) == 1: return c[0]
    c = [(x, y, bk, False) for h, a, x, y, bk in zip(close.home, close.away, close.hs, close['as'], close.bk) if hit(h, home) or hit(a, away) or tok(h) == tok(home) and tok(a) == tok(away)]
    if len(c) == 1: return c[0]
    return None

def outcomes(bk, mkey):
    for m in bk['markets']:
        if m['key'] == mkey: return m['outcomes']
    return None
def two(oc, mkey, home, away):
    # returns (line_home_or_total, price_home_or_over, price_away_or_under)
    if not oc or len(oc) != 2: return None
    if mkey == 'totals':
        o = next((x for x in oc if x['name'] == 'Over'), None); u = next((x for x in oc if x['name'] == 'Under'), None)
        if not o or not u or o.get('point') != u.get('point'): return None
        return (o['point'], o['price'], u['price'])
    h = next((x for x in oc if x['name'] == home), None); a = next((x for x in oc if x['name'] == away), None)
    if not h or not a: return None
    if mkey == 'spreads':
        if h.get('point') is None or a.get('point') is None or abs(h['point'] + a['point']) > 1e-9: return None
        return (h['point'], h['price'], a['price'])
    return (0.0, h['price'], a['price'])
def ok(o): return o is not None and 100 <= abs(o) <= 5000
def fair_first(e, mkey, L, slope):
    # no-vig P(first side: home cover / over / home win) at line L, translated from e's line
    p = imp(e[1]) / (imp(e[1]) + imp(e[2]))
    if mkey == 'h2h': return p
    d = L - e[0]
    if abs(d) > MAXD + 1e-9: return None
    if mkey == 'spreads' and TRIM:   # Dec 15 zero-band fix (live scanner effD): no credit for the (-0.5, +0.5) band
        lo, hi = min(e[0], L), max(e[0], L); d = np.sign(d) * (abs(d) - max(0.0, min(hi, .5) - max(lo, -.5)))
    return p + slope * d if mkey == 'spreads' else p - slope * d

rows = []
for f in sorted(glob.glob(f'{ROOT}/oddsapi_hist/*/*.json')):
    rec = json.load(open(f)); lg = rec['sport']; slopes = SL[lg]
    snaps = sorted(rec['snaps'], key=lambda s: s['at'])
    # last pre-tip Pinnacle per game across this day's snapshots (proxy close) + all snapshots for movement
    pin_by_game = {}
    for s in snaps:
        at = pd.Timestamp(s['at'])
        for g in s['data']:
            if pd.Timestamp(g['commence_time']) <= at: continue
            pk = next((b for b in g['bookmakers'] if b['key'] == 'pinnacle'), None)
            if pk: pin_by_game.setdefault(g['id'], []).append((at, pk))
    for si, s in enumerate(snaps):
        at = pd.Timestamp(s['at'])
        for g in s['data']:
            st = pd.Timestamp(g['commence_time'])
            if st <= at + pd.Timedelta(minutes=10): continue
            home, away = g['home_team'], g['away_team']
            bks = {b['key']: b for b in g['bookmakers']}
            if 'pinnacle' not in bks: continue
            sc = find_score(lg, st, home, away)
            if sc is None: continue
            hs, as_, sbk, swp = sc
            def usclose(mkey, L, slope):
                if not sbk: return None
                v = []
                key = {'spreads': 'sc', 'totals': 'tc', 'h2h': 'mc'}[mkey]
                for b, B in sbk.items():
                    e = B.get(key) or {}
                    if mkey == 'totals': t, a1, a2 = e.get('t'), e.get('op'), e.get('up')
                    elif mkey == 'spreads': t, a1, a2 = e.get('hs'), e.get('hp'), e.get('ap')
                    else: t, a1, a2 = 0.0, e.get('hp'), e.get('ap')
                    if t is None or not ok(a1) or not ok(a2): continue
                    if swp and mkey != 'totals': t, a1, a2 = (-t if mkey == 'spreads' else 0.0), a2, a1
                    f = fair_first((t, a1, a2), mkey, L, slope)
                    if f is not None: v.append(f)
                return float(np.median(v)) if len(v) >= 3 else None
            for mkey in ['spreads', 'totals', 'h2h']:
                ents = {}
                for k, b in bks.items():
                    e = two(outcomes(b, mkey), mkey, home, away)
                    if e and ok(e[1]) and ok(e[2]): ents[k] = e
                if 'pinnacle' not in ents: continue
                pe = ents['pinnacle']; slope = slopes.get(mkey, 0)
                pin_hold = imp(pe[1]) + imp(pe[2]) - 1
                # Pinnacle close proxy: last pre-tip pinnacle snapshot for this game
                pl = pin_by_game.get(g['id'], []); pclose = None
                if pl:
                    ce = two(outcomes(pl[-1][1], mkey), mkey, home, away)
                    if ce and ok(ce[1]) and ok(ce[2]): pclose = ce
                # previous snapshot pinnacle (movement)
                prev = [x for x in pl if x[0] < at]
                pprev = two(outcomes(prev[-1][1], mkey), mkey, home, away) if prev else None
                for B in TARGET:
                    if B not in ents: continue
                    e = ents[B]; L = e[0]
                    p1 = fair_first(pe, mkey, L, slope)
                    if p1 is None: continue
                    others = [fair_first(x, mkey, L, slope) for k, x in ents.items() if k not in (B, 'pinnacle', 'betonlineag', 'lowvig')]
                    others = [x for x in others if x is not None]
                    cons1 = float(np.median(others)) if len(others) >= 3 else None
                    bol = ents.get('betonlineag') or ents.get('lowvig')
                    bol1 = fair_first(bol, mkey, L, slope) if bol else None
                    pc1 = fair_first(pclose, mkey, L, slope) if pclose else None
                    uc1 = usclose(mkey, L, slope)
                    for side in (0, 1):
                        price = e[1] if side == 0 else e[2]
                        if not (-250 <= price <= 250): continue
                        P = p1 if side == 0 else 1 - p1
                        ev = P * dec(price) - 1
                        if ev < 0.0: continue
                        if mkey == 'spreads':
                            bl = L if side == 0 else -L; m = (hs - as_ + L) if side == 0 else (as_ - hs - L)
                        elif mkey == 'totals':
                            bl = L; m = (hs + as_ - L) if side == 0 else (L - hs - as_)
                        else:
                            bl = np.nan; m = (hs - as_) if side == 0 else (as_ - hs)
                        res = 1.0 if m > 0 else 0.5 if m == 0 else 0.0
                        pinL = pe[0] if side == 0 or mkey == 'totals' else -pe[0]
                        rows.append(dict(lg=lg, mk=mkey, book=B, side=side, gid=g['id'], at=at, start=st, home=home, away=away, hrs=(st - at).total_seconds() / 3600,
                            price=price, dec=dec(price), P=P, ev=ev, ev_cons=(((cons1 if side == 0 else 1 - cons1) * dec(price) - 1) if cons1 is not None else np.nan),
                            ev_bol=(((bol1 if side == 0 else 1 - bol1) * dec(price) - 1) if bol1 is not None else np.nan),
                            line=bl, pin_line=pinL if mkey != 'h2h' else np.nan, ldiff=(abs(L - pe[0]) if mkey != 'h2h' else 0.0), pin_hold=pin_hold,
                            pin_lim=None, nbooks=len(ents),
                            pin_move=((pe[0] - pprev[0]) * (1 if side == 0 else -1) if (pprev and mkey != 'h2h') else (((imp(pe[1]) / (imp(pe[1]) + imp(pe[2]))) - (imp(pprev[1]) / (imp(pprev[1]) + imp(pprev[2])))) * (1 if side == 0 else -1) if pprev else np.nan)),
                            res=res, pnl=(dec(price) - 1) if res == 1 else (-1.0 if res == 0 else 0.0),
                            clv=(((pc1 if side == 0 else 1 - pc1) * dec(price) - 1) if pc1 is not None else np.nan),
                            uclv=(((uc1 if side == 0 else 1 - uc1) * dec(price) - 1) if uc1 is not None else np.nan),
                            season=('train' if st < pd.Timestamp('2026-07-01', tz='UTC') else 'holdout')))
df = pd.DataFrame(rows)
df.to_pickle('/tmp/model/hist_cands.pkl')
print(len(df), df.groupby(['lg', 'season']).size().to_dict())
print('games w/ scores:', df.gid.nunique())
