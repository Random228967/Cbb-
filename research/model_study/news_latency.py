# D23a news-latency map (Dec 23 2026). See EXPLORATION_LOG D23a for the pre-registered rule.
# Usage: python3 research/model_study/news_latency.py [/tmp/od/ticks]
# Deviation from the written rule (logged): FantasyPros minutes history is not kept (fp_today.json has 2 commits), so the >= 20 min filter
# is replaced by: report ALL players, and separately players with a Pinnacle Points prop line >= 9.5 in our pinp ticks (Dec 21+ only).
import gzip, json, glob, sys, os, statistics as st, collections, random, datetime as dt
root = sys.argv[1] if len(sys.argv) > 1 else '/tmp/od/ticks'
meta = {}; pin = collections.defaultdict(list); us = collections.defaultdict(list); inj = []; pts = collections.defaultdict(float)
for f in sorted(glob.glob(f'{root}/2026/12/*/*.gz')):
    for l in gzip.open(f, 'rt'):
        try: r = json.loads(l)
        except Exception: continue
        if 'm' in r:
            if r.get('lg') == 'NBA': meta[(r['m'], r['g'])] = r
            continue
        s = r.get('s')
        if s == 'inj' and r.get('k') == 'NBA': inj.append(r)
        elif s == 'pin' and r.get('k') in ('s', 't'): pin[r['g']].append((r['t'], r['k'], r['v'][0]))
        elif s == 'sbr' and r.get('k') in ('s', 't') and r.get('b') in ('draftkings', 'fanduel'): us[r['g']].append((r['t'], r['b'], r['k'], r['v'][0]))
        elif s == 'pinp' and r.get('k') == 'Points': pts[r['b']] = max(pts[r['b']], r['v'][0])
P = {g: m for (k, g), m in meta.items() if k == 'pin'}; S = {g: m for (k, g), m in meta.items() if k == 'sbr'}
T = lambda x: dt.datetime.fromisoformat(x.replace('Z', '+00:00')).timestamp()
def game_for(team, t):
    best = None
    for g, m in P.items():
        if team in (m['home'], m['away']):
            d = T(m['start']) - t
            if 600 <= d <= 12 * 3600 and (best is None or d < best[1]): best = (g, d)
    return best
def sbr_for(pm):
    for g, m in S.items():
        if m['home'] == pm['home'] and m['away'] == pm['away'] and abs(T(m['start']) - T(pm['start'])) < 4 * 3600: return g
def pin_at(g, k, t):
    xs = [v for (tt, kk, v) in sorted(pin[g]) if kk == k and tt <= t]
    return xs[-1] if xs else None
def pin_move(g, t0, lo, hi):
    out = {}
    for k in ('s', 't'):
        base = pin_at(g, k, t0 + lo)
        if base is None: continue
        for (tt, kk, v) in sorted(pin[g]):
            if kk == k and t0 + lo < tt <= t0 + hi and abs(v - base) >= 0.5: out[k] = (tt - t0, base, v); break
    return out
# events
last = {}; ev = []
for r in sorted(inj, key=lambda r: r['t']):
    key = (r['g'], r['b']); stt = r['v'][0]
    prev = last.get(key); last[key] = stt
    if prev is None or prev == stt or stt not in ('Out', 'Doubtful') or prev in ('Out', 'Doubtful'): continue
    gm = game_for(r['g'], r['t'])
    if not gm: continue
    ev.append(dict(t=r['t'], team=r['g'], player=r['b'], st=stt, prev=prev, g=gm[0], htt=gm[1] / 3600, rot=pts.get(r['b'], 0) >= 9.5))
print('qualifying events', len(ev), '| with Pinnacle Points prop >= 9.5:', sum(e['rot'] for e in ev))
band = lambda h: 0 if h < 3 else 1 if h < 6 else 2
res = []
for e in ev:
    m = pin_move(e['g'], e['t'], -120 * 60, 60 * 60)   # any move -120..+60 min (base = tick before -120)
    m60 = pin_move(e['g'], e['t'], 0, 60 * 60)         # move after the post only
    sg = sbr_for(P[e['g']]); lag = {}
    for k, (dtm, b0, v) in m.items():
        for bk in ('draftkings', 'fanduel'):
            xs = [(tt, vv) for (tt, b, kk, vv) in sorted(us.get(sg, [])) if b == bk and kk == k]
            if not xs: continue
            tmove = e['t'] + dtm
            # P-home spread sign vs SBR home spread sign are both 'home number'; match within 0.5 of pinnacle's new number
            hit = next((tt for (tt, vv) in xs if tt >= tmove - 3600 and abs(vv - v) <= 0.5 and abs(vv - b0) >= 0.5), None)
            before = [vv for (tt, vv) in xs if tt <= e['t'] + 300]
            stale5 = bool(before) and abs(before[-1] - v) >= 0.5 and dtm <= 300   # pinnacle already moved by +5 min, book still off its new number at +5 min
            lag[(k, bk)] = (None if hit is None else (hit - tmove) / 60, stale5)
    res.append(dict(e, any=bool(m), after=bool(m60), mv=m, lag=lag, sg=sg))
n = len(res)
if n:
    print(f"Pinnacle moved >=0.5 in -120..+60 min: {sum(r['any'] for r in res)}/{n}; in 0..+60 only: {sum(r['after'] for r in res)}/{n}")
    t_first = [min(v[0] for v in r['mv'].values()) / 60 for r in res if r['mv']]
    if t_first: print(f"Pinnacle first-move time vs ESPN tick (min): median {st.median(t_first):+.0f}; before the post {sum(x<0 for x in t_first)}/{len(t_first)}")
    lags = [v[0] for r in res for v in r['lag'].values() if v[0] is not None]
    if lags: print(f"DK/FD minutes to reach Pinnacle's new number (from Pinnacle's move): n={len(lags)} median {st.median(lags):+.0f}")
    nolag = sum(1 for r in res for v in r['lag'].values() if v[0] is None); print('book never matched within the window/game:', nolag)
    win = [r for r in res if any(v[1] for v in r['lag'].values())]
    print(f"BETTABLE WINDOW (Pinnacle moved by +5 min, DK or FD still off at +5 min): {len(win)}/{n} = {len(win)/n:.0%}")
    for r in win[:15]: print('  ', dt.datetime.utcfromtimestamp(r['t']).strftime('%m-%d %H:%M'), r['team'], r['player'], r['prev'], '->', r['st'], {k: (round(v[0]/60), v[1], v[2]) for k, v in r['mv'].items()}, {f'{k[0]}{k[1][:2]}': v for k, v in r['lag'].items()})
    for lab, sub in (('rotation proxy', [r for r in res if r['rot']]), ('others', [r for r in res if not r['rot']])):
        if sub: print(f"  {lab}: n={len(sub)} moved 0..+60 {sum(r['after'] for r in sub)}  window {sum(any(v[1] for v in r['lag'].values()) for r in sub)}")
# control windows
random.seed(7); evt = collections.defaultdict(list)
for e in ev: evt[e['g']].append(e['t'])
ctl = collections.Counter(); ctln = collections.Counter()
for g, m in P.items():
    if not pin[g]: continue
    tip = T(m['start']); ts = [tt for (tt, _, _) in pin[g]]
    for _ in range(6):
        t0 = random.uniform(max(min(ts), tip - 12 * 3600), tip - 600)
        if t0 >= tip - 600 or any(abs(t0 - x) < 90 * 60 for x in evt[g]): continue
        b = band((tip - t0) / 3600); ctln[b] += 1; ctl[b] += bool(pin_move(g, t0, 0, 3600))
evb = collections.Counter(band(r['htt']) for r in res); evm = collections.Counter(band(r['htt']) for r in res if r['after'])
for b in (0, 1, 2):
    print(f"hours-to-tip band {['0-3','3-6','6-12'][b]}: news moved {evm[b]}/{evb[b]} | control {ctl[b]}/{ctln[b]} = {ctl[b]/max(ctln[b],1):.0%}")

# ---- Refinement (same run, logged as a measurement fix, not a new variant): a book is STALE only if, 5 min after Pinnacle's move, it still sits
# at Pinnacle's OLD number (within 0.25) and Pinnacle's move is news-linked (-30..+5 min around the ESPN post). Compare with every other Pinnacle
# move of >= 0.5 in the same games (base rate). Also: points from the book's stale number to Pinnacle's last pre-tip number, in the move's direction.
def stale_after(g, k, tm, b0, v):
    sg = sbr_for(P[g]); out = {}
    for bk in ('draftkings', 'fanduel'):
        xs = [(tt, vv) for (tt, b, kk, vv) in sorted(us.get(sg, [])) if b == bk and kk == k and tt <= tm + 300]
        if not xs or xs[-1][0] < tm - 3 * 3600: continue
        bv = xs[-1][1]
        out[bk] = (abs(bv - b0) <= 0.25, bv)
    return out
def close_of(g, k):
    tip = T(P[g]['start']); xs = [v for (tt, kk, v) in sorted(pin[g]) if kk == k and tt <= tip]
    return xs[-1] if xs else None
def summar(rows, lab):
    n = len(rows); st_ = [r for r in rows if r[2]]; pts_ = [r[3] for r in st_ if r[3] is not None]
    print(f"{lab}: Pinnacle moves {n}, DK/FD still at the OLD number 5 min later {len(st_)} ({len(st_)/max(n,1):.0%})" + (f", stale number vs Pinnacle close in the move's direction: mean {st.mean(pts_):+.2f} pts, median {st.median(pts_):+.2f}, n={len(pts_)}" if pts_ else ''))
newsrows, baserows, seen = [], [], set()
evt_t = collections.defaultdict(list)
for e in ev: evt_t[e['g']].append(e['t'])
for g in P:
    for k in ('s', 't'):
        xs = [(tt, v) for (tt, kk, v) in sorted(pin[g]) if kk == k and tt < T(P[g]['start'])]
        for i in range(1, len(xs)):
            tm, v = xs[i]; b0 = xs[i - 1][1]
            if abs(v - b0) < 0.5: continue
            news = any(-300 <= tm - x <= 1800 for x in evt_t[g])
            for bk, (stale, bv) in stale_after(g, k, tm, b0, v).items():
                c = close_of(g, k); d = (1 if v > b0 else -1)
                gain = None if c is None else (c - bv) * d   # >0 = the stale number beat Pinnacle's close
                (newsrows if news else baserows).append((g, k, stale, gain if stale else None, bk))
print('\n== STALE-BOOK CHECK (refined) ==')
summar(newsrows, 'news-linked'); summar(baserows, 'all other Pinnacle moves')
for k in ('s', 't'):
    summar([r for r in newsrows if r[1] == k], f'  news {k}'); summar([r for r in baserows if r[1] == k], f'  other {k}')
print('distinct games with a news-linked stale DK/FD number:', len({r[0] for r in newsrows if r[2]}))
