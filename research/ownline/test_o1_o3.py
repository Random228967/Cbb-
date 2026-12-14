# O1 / O3 (pre-registered Dec 14 2026, EXPLORATION_LOG.md). Needs /tmp/model/own_ncaab.pkl (ratings.py) and /tmp/od.
import json, glob, re
import numpy as np, pandas as pd
R = pd.read_pickle('/tmp/model/own_ncaab.pkl'); R['margin'] = R.hs - R.as_
def norm(x):
    n = str(x or '').lower(); n = re.sub(r"['’.]", '', n).replace('&', ' and '); n = re.sub(r'[^a-z0-9 ]', ' ', n)
    n = re.sub(r'\b(saint|state|st)\b', 'st', n); return re.sub(r'\s+', ' ', n).strip()
def hit(a, b):
    x, y = norm(a), norm(b); return len(x) >= 3 and len(y) >= 3 and (x == y or x.startswith(y + ' ') or y.startswith(x + ' '))
# ---- Pinnacle first/last snapshot spread per NCAAB event (Odds API history)
ev = {}
for f in sorted(glob.glob('/tmp/od/oddsapi_hist/basketball_ncaab/*.json')):
    d = json.load(open(f))
    for s in sorted(d['snaps'], key=lambda s: s['at']):
        at = pd.Timestamp(s['at'])
        for g in s['data']:
            st = pd.Timestamp(g['commence_time'])
            if st <= at: continue
            pk = next((b for b in g['bookmakers'] if b['key'] == 'pinnacle'), None)
            if not pk: continue
            m = next((m for m in pk['markets'] if m['key'] == 'spreads'), None)
            if not m: continue
            h = next((o for o in m['outcomes'] if o['name'] == g['home_team']), None)
            if not h: continue
            e = ev.setdefault(g['id'], dict(home=g['home_team'], away=g['away_team'], start=st, snaps=[]))
            e['snaps'].append((at, h['point']))
E2 = pd.DataFrame([dict(eid=k, home=v['home'], away=v['away'], start=v['start'], first=v['snaps'][0][1], last=v['snaps'][-1][1],
                        t0=v['snaps'][0][0], n=len(v['snaps'])) for k, v in ev.items()])
# match to ESPN games (same day +-12h, both names)
R['start'] = R.date
idx = R.set_index('day')
rows = []
for x in E2.itertuples():
    c = R[(R.start - x.start).abs() <= pd.Timedelta(hours=12)]
    m = c[[hit(a, x.home) and hit(b, x.away) for a, b in zip(c.home, c.away)]]
    sw = False
    if m.empty:
        m = c[[hit(a, x.away) and hit(b, x.home) for a, b in zip(c.home, c.away)]]; sw = True
    if len(m) != 1: continue
    g = m.iloc[0]
    own_home_line = -g.own_m if not sw else g.own_m        # in the Odds API home team's spread units
    rows.append(dict(eid=x.eid, start=x.start, first=x.first, last=x.last, own=own_home_line, nobs=g.nobs, season='train' if x.start < pd.Timestamp('2026-07-01', tz='UTC') else 'holdout'))
P = pd.DataFrame(rows); print('Pinnacle events matched', len(P), 'of', len(E2))
P['dis'] = P.own - P['first']; P['mv'] = P['last'] - P['first']
for th in (3,):
    q = P[(P.dis.abs() >= th) & (P.mv != 0) & (P.nobs >= 3)]
    for s, g in q.groupby('season'):
        tow = (np.sign(g.mv) == np.sign(g.dis)).mean()
        print(f'O1 Pinnacle |own-first|>={th}: {s} n={len(g)} moved toward ours {tow:.1%}  mean move toward {np.mean(g.mv*np.sign(g.dis)):.2f} pts')
    a = P[(P.mv != 0) & (P.nobs >= 3)]
    print('  (all moved games, corr(dis, move) by season:', a.groupby('season').apply(lambda g: round(np.corrcoef(g.dis, g.mv)[0, 1], 3)).to_dict(), ')')
# ---- O1 on DK/ESPN BET open->close, O3 vs close
D = R[R.open_spread.notna() & R.close_spread.notna() & (R.nobs >= 3)].copy()
D['split'] = np.where(D.season == 2024, 'build', np.where(D.season == 2025, 'screen', 'holdout'))
D['dis'] = (-D.own_m) - D.open_spread; D['mv'] = D.close_spread - D.open_spread
q = D[(D.dis.abs() >= 3) & (D.mv != 0)]
print('\nO1 DK/ESPN open->close, |own-open|>=3:'); print(q.groupby('split').apply(lambda g: pd.Series(dict(n=len(g), toward=(np.sign(g.mv) == np.sign(g.dis)).mean().round(3), pts=(g.mv * np.sign(g.dis)).mean().round(2)))))
D['dc'] = (-D.own_m) - D.close_spread          # + = we think home is worse than the close says -> bet away
q = D[D.dc.abs() >= 4].copy()
q['res'] = np.sign((D.margin + D.close_spread)[q.index] * -np.sign(q.dc))   # + = our side covered
q = q[q.res != 0]
print('\nO3 own vs close |diff|>=4, ATS of our side:'); print(q.groupby('split').apply(lambda g: pd.Series(dict(n=len(g), win=(g.res > 0).mean().round(3)))))
P.to_pickle('/tmp/model/pin_first_last.pkl')
