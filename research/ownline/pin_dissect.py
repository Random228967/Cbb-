# P1: whom does Pinnacle's NCAAB spread follow between its first and last Odds API snapshot? (descriptive)
import json, glob, re
import numpy as np, pandas as pd
R = pd.read_pickle('/tmp/model/own_ncaab.pkl')
def norm(x):
    n = str(x or '').lower(); n = re.sub(r"['’.]", '', n).replace('&', ' and '); n = re.sub(r'[^a-z0-9 ]', ' ', n)
    n = re.sub(r'\b(saint|state|st)\b', 'st', n); return re.sub(r'\s+', ' ', n).strip()
def hit(a, b):
    x, y = norm(a), norm(b); return len(x) >= 3 and len(y) >= 3 and (x == y or x.startswith(y + ' ') or y.startswith(x + ' '))
US = ['draftkings', 'fanduel', 'fanatics', 'betmgm', 'williamhill_us', 'betrivers', 'espnbet']; OFF = ['betonlineag', 'lowvig']
ev = {}
for f in sorted(glob.glob('/tmp/od/oddsapi_hist/basketball_ncaab/*.json')):
    for s in json.load(open(f))['snaps']:
        at = pd.Timestamp(s['at'])
        for g in s['data']:
            st = pd.Timestamp(g['commence_time'])
            if st <= at: continue
            ln = {}
            for b in g['bookmakers']:
                m = next((m for m in b['markets'] if m['key'] == 'spreads'), None)
                h = m and next((o for o in m['outcomes'] if o['name'] == g['home_team']), None)
                if h and h.get('point') is not None: ln[b['key']] = h['point']
            if 'pinnacle' not in ln: continue
            ev.setdefault(g['id'], dict(home=g['home_team'], away=g['away_team'], start=st, s=[]))['s'].append((at, ln))
rows = []
for k, v in ev.items():
    S = sorted(v['s'], key=lambda x: x[0])
    if len(S) < 2: continue
    (t0, a), (t1, b) = S[0], S[-1]
    us = [a[x] for x in US if x in a]; off = [a[x] for x in OFF if x in a]
    if len(us) < 3: continue
    c = R[(R.date - v['start']).abs() <= pd.Timedelta(hours=12)]
    m = c[[hit(x, v['home']) and hit(y, v['away']) for x, y in zip(c.home, c.away)]]; sw = False
    if m.empty: m = c[[hit(x, v['away']) and hit(y, v['home']) for x, y in zip(c.home, c.away)]]; sw = True
    own = np.nan
    if len(m) == 1 and m.iloc[0].nobs >= 3: own = (m.iloc[0].own_m if sw else -m.iloc[0].own_m)
    us1 = [b[x] for x in US if x in b]
    rows.append(dict(split='train' if v['start'] < pd.Timestamp('2026-07-01', tz='UTC') else 'holdout', pin0=a['pinnacle'], pin1=b['pinnacle'],
                     us0=np.median(us), us1=np.median(us1) if us1 else np.nan, off0=np.median(off) if off else np.nan, own=own,
                     hrs=(v['start'] - t0).total_seconds() / 3600))
D = pd.DataFrame(rows); D['mv'] = D.pin1 - D.pin0; D['d_us'] = D.us0 - D.pin0; D['d_own'] = D.own - D.pin0; D['d_off'] = D.off0 - D.pin0
D['us_mv'] = D.us1 - D.us0
for s, g in D.dropna(subset=['own']).groupby('split'):
    X = np.column_stack([np.ones(len(g)), g.d_us, g.d_own]); beta = np.linalg.lstsq(X, g.mv, rcond=None)[0]
    print(f'{s}: n={len(g)}  Pinnacle move = {beta[0]:+.2f} + {beta[1]:.2f}*(US median - Pin) + {beta[2]:.3f}*(our model - Pin)')
    q = g[g.d_us.abs() >= 1]
    print(f'   when US median differs by >= 1 pt (n={len(q)}): Pinnacle moved toward US {np.mean(np.sign(q.mv) == np.sign(q.d_us)):.0%} of all, '
          f'stayed {np.mean(q.mv == 0):.0%}; US moved toward Pinnacle {np.mean(np.sign(q.us_mv) == -np.sign(q.d_us)):.0%}')
print('\nshare of first-snapshot gaps closed by each side (|US-Pin| >= 1):')
q = D[D.d_us.abs() >= 1].copy(); gap = q.d_us
q['pin_share'] = (q.mv / gap).clip(-1, 2); q['us_share'] = (-q.us_mv / gap).clip(-1, 2)
print(q.groupby('split')[['pin_share', 'us_share']].mean().round(2))
