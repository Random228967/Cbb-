# D1-D3 (pre-registered Dec 14 2026): our own first-half lines derived from the full-game consensus close vs US books' 1H lines.
import glob, gzip, json, re, sys
import numpy as np, pandas as pd
OD = '/tmp/od'
def norm(x):
    n = str(x or '').lower(); n = re.sub(r"['’.]", '', n).replace('&', ' and '); n = re.sub(r'[^a-z0-9 ]', ' ', n)
    n = re.sub(r'\b(saint|state|st)\b', 'st', n); return re.sub(r'\s+', ' ', n).strip()
def hit(a, b):
    x, y = norm(a), norm(b); return len(x) >= 3 and len(y) >= 3 and (x == y or x.startswith(y + ' ') or y.startswith(x + ' '))
dec = lambda o: 1 + o / 100 if o > 0 else 1 + 100 / -o
MINE = ['draftkings', 'fanduel', 'fanatics']
def season_of(day):
    y, m = int(day[:4]), int(day[4:6]); return y + (1 if m >= 8 else 0)
def full_close(sport):
    files = glob.glob(f'{OD}/sbr2/{sport}/*.gz') + (glob.glob(f'{OD}/sbr/*.gz') if sport == 'ncaa-basketball' else [])
    out = {}
    for f in files:
        for l in gzip.open(f, 'rt'):
            g = json.loads(l); s, t, so, to = [], [], [], []
            for b, v in g['books'].items():
                sc, tc, o1, o2 = v.get('sc') or {}, v.get('tc') or {}, v.get('so') or {}, v.get('to') or {}
                if sc.get('hs') is not None: s.append(sc['hs'])
                if tc.get('t') is not None: t.append(tc['t'])
                if o1.get('hs') is not None: so.append(o1['hs'])
                if o2.get('t') is not None: to.append(o2['t'])
            if len(s) >= 3 and len(t) >= 3:
                out[g['gid']] = (float(np.median(s)), float(np.median(t)), float(np.median(so)) if len(so) >= 3 else np.nan, float(np.median(to)) if len(to) >= 3 else np.nan)
    return out
def run(sport, build, screen, hold, n_periods_half):
    FC = full_close(sport)
    sbr = [json.loads(l) for f in sorted(glob.glob(f'{OD}/research/h1/sbr_{sport}_*.gz')) for l in gzip.open(f, 'rt')]
    esp = [json.loads(l) for f in sorted(glob.glob(f'{OD}/research/h1/espn_{sport}_*.gz')) for l in gzip.open(f, 'rt')]
    E = {}
    for e in esp: E.setdefault(e['day'], []).append(e)
    rows = []
    for g in sbr:
        if g['gid'] not in FC: continue
        cand = E.get(g['day'], []) + E.get(str(int(g['day']) + 1), [])
        m = [e for e in cand if hit(e['home'], g['home']) and hit(e['away'], g['away'])]
        if len(m) != 1 or len(m[0]['hl']) < n_periods_half or len(m[0]['al']) < n_periods_half: continue
        e = m[0]; h1h = sum(e['hl'][:n_periods_half]); h1a = sum(e['al'][:n_periods_half])
        S, T, So, To = FC[g['gid']]
        for b in MINE:
            v = g['books'].get(b) or {}
            rows.append(dict(gid=g['gid'], day=g['day'], season=season_of(g['day']), book=b, S=S, T=T, So=So, To=To, h1m=h1h - h1a, h1t=h1h + h1a,
                             s1=v.get('s1c'), t1=v.get('t1c'), s1o=v.get('s1o'), t1o=v.get('t1o')))
    D = pd.DataFrame(rows)
    D['split'] = D.season.map(lambda s: 'build' if s in build else 'screen' if s in screen else 'holdout' if s in hold else 'x')
    G = D.drop_duplicates('gid'); B = G[G.split == 'build']
    if len(B) < 100: print(sport, 'not enough build data yet', len(B)); return
    a, b, c = np.linalg.lstsq(np.column_stack([B['T'], B.S.abs(), np.ones(len(B))]), B.h1t, rcond=None)[0]
    k, mm = np.linalg.lstsq(np.column_stack([B.S, np.ones(len(B))]), -B.h1m, rcond=None)[0]   # home 1H spread ~ k*S + m
    print(f'\n{sport}: build games {len(B)} | 1H total = {a:.4f}*T {b:+.3f}*|S| {c:+.2f}  | 1H home spread = {k:.3f}*S {mm:+.2f}')
    print('   share check: mean 1H/total by |S| bucket (build):', B.assign(sh=B.h1t / (B.h1m * 0 + B['T'])).groupby(pd.cut(B.S.abs(), [0, 3, 7, 12, 20, 60])).sh.mean().round(4).to_dict())
    D['fair_t'] = a * D['T'] + b * D.S.abs() + c; D['fair_s'] = k * D.S + mm
    D['fair_to'] = a * D['To'] + b * D.So.abs() + c; D['fair_so'] = k * D.So + mm
    out = []
    for r in D.itertuples():
        if sport == 'ncaa-basketball':          # D4: at the OPEN
            if r.t1o and r.t1o[0] is not None and r.t1o[1] and r.t1o[2] and not np.isnan(r.fair_to):
                L, op, up = r.t1o; d = r.fair_to - L
                if abs(d) >= 1.5:
                    pr = op if d > 0 else up
                    if pr is not None and pr >= -125:
                        res = np.sign((r.h1t - L) * (1 if d > 0 else -1))
                        out.append(dict(test='D4 1H total OPEN th1.5', split=r.split, gid=r.gid, book=r.book, res=res, pnl=(dec(pr) - 1) if res > 0 else (-1.0 if res < 0 else 0.0)))
            if r.s1o and r.s1o[0] is not None and r.s1o[1] and r.s1o[2] and not np.isnan(r.fair_so):
                L, hp, ap = r.s1o; d = L - r.fair_so
                if abs(d) >= 1.0:
                    pr = hp if d > 0 else ap
                    if pr is not None and pr >= -125:
                        res = np.sign((r.h1m + L) * (1 if d > 0 else -1))
                        out.append(dict(test='D4 1H spread OPEN th1.0', split=r.split, gid=r.gid, book=r.book, res=res, pnl=(dec(pr) - 1) if res > 0 else (-1.0 if res < 0 else 0.0)))
        if r.t1 and r.t1[0] is not None and r.t1[1] and r.t1[2]:
            L, op, up = r.t1; d = r.fair_t - L
            for th in (1.5, 2.5):
                if abs(d) >= th:
                    side = 'over' if d > 0 else 'under'; pr = op if d > 0 else up
                    if pr is None or pr < -125: continue
                    res = np.sign((r.h1t - L) * (1 if d > 0 else -1))
                    out.append(dict(test=f'1H total th{th}', split=r.split, gid=r.gid, book=r.book, res=res, pnl=(dec(pr) - 1) if res > 0 else (-1.0 if res < 0 else 0.0)))
        if r.s1 and r.s1[0] is not None and r.s1[1] and r.s1[2]:
            L, hp, ap = r.s1; d = L - r.fair_s          # + = home getting more points than fair -> bet home
            for th in (1.0,):
                if abs(d) >= th:
                    pr = hp if d > 0 else ap
                    if pr is None or pr < -125: continue
                    res = np.sign((r.h1m + L) * (1 if d > 0 else -1))
                    out.append(dict(test=f'1H spread th{th}', split=r.split, gid=r.gid, book=r.book, res=res, pnl=(dec(pr) - 1) if res > 0 else (-1.0 if res < 0 else 0.0)))
    O = pd.DataFrame(out); O = O[O.res != 0]
    # one bet per game per test: best book = first listed (DK, FD, Fanatics) for simplicity; report both per-book and per-game
    f = lambda g: pd.Series(dict(n=len(g), win=(g.res > 0).mean().round(3), roi=g.pnl.mean().round(3)))
    print(O[O.split != 'x'].groupby(['test', 'split']).apply(f))
    print('  one bet per game:'); print(O[O.split != 'x'].drop_duplicates(['test', 'gid']).groupby(['test', 'split']).apply(f))
    D.to_pickle(f'/tmp/model/h1_{sport}.pkl')
which = sys.argv[1] if len(sys.argv) > 1 else 'all'
if which in ('all', 'ncaab'): run('ncaa-basketball', {2024}, {2025}, {2026, 2027}, 1)
if which in ('all', 'nba'): run('nba-basketball', {2025}, {2026}, {2027}, 2)   # NBA: SBR full-game lines start Oct 2024 -> build 2024-25
