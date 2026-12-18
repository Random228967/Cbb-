# Z7 (Dec 18 2026): "who moved first". For each logged pick, minutes since Pinnacle last changed that game/market (from our tick
# collector) at the moment the pick was logged, vs its CLV against Pinnacle's true close (archive, zero-band translation; clv_recheck.py).
# Usage: python3 research/model_study/who_moved.py [/tmp/od]
import sys, os, glob, gzip, json, datetime as dt
import numpy as np, pandas as pd
sys.path.insert(0, os.path.dirname(__file__))
ROOT = sys.argv[1] if len(sys.argv) > 1 else '/tmp/od'
sys.argv = [sys.argv[0], ROOT]
import clv_recheck as C
meta, rows, spans, bmeta, brows = {}, [], [], {}, []
for f in sorted(glob.glob(f'{ROOT}/ticks/*/*/*/*.jsonl.gz')):
    ts, npin = [], 0
    for l in gzip.open(f, 'rt'):
        try: o = json.loads(l)
        except Exception: continue
        if 'm' in o and 't' not in o:
            if o['m'] == 'pin': meta[o['g']] = o
            elif o['m'] == 'sbr': bmeta[o['g']] = o
        else:
            ts.append(o['t'])
            if o.get('s') == 'pin': rows.append((o['g'], o['k'], o['t'], json.dumps(o['v']))); npin += 1
            elif o.get('s') == 'sbr' and o['k'] in ('s', 't', 'm'): brows.append((o['g'], o['b'], o['k'], o['t'], json.dumps(o['v'][:1] if o['k'] != 'm' else o['v'])))
    if ts and npin: spans.append((min(ts), max(ts)))
T = pd.DataFrame(rows, columns=['g', 'k', 't', 'v']).drop_duplicates().sort_values('t')
# collector coverage: times with ANY pinnacle tick -> passes; a pick needs coverage in the 2 h before it
cov = np.sort(T.t.unique())
series = {key: g for key, g in T.groupby(['g', 'k'])}
B = pd.DataFrame(brows, columns=['g', 'b', 'k', 't', 'v']).drop_duplicates().sort_values('t')
bseries = {key: g for key, g in B.groupby(['g', 'b', 'k'])}
def book_static(p, lt):
    # minutes since the BOOK last changed its LINE (spreads/totals) or price (ML) on our own US-book timeline (SBR, then Action Network)
    t = C.P(p['commence_time']); h, a = C.teams(p)
    for g, m in bmeta.items():
        if m['lg'] != p['league'] or abs((C.P(m['start']) - t).total_seconds()) > 6 * 3600: continue
        if not ((C.hit(m['home'], h) and C.hit(m['away'], a)) or (C.hit(m['home'], a) and C.hit(m['away'], h))): continue
        S = bseries.get((g, p['book'], p['mk']))
        if S is None: continue
        S = S[S.t <= lt + 60]; vals = list(zip(S.t, S.v)); lc = None
        for (t0, v0), (t1, v1) in zip(vals, vals[1:]):
            if v1 != v0: lc = t1
        if vals: return (lt - (lc or vals[0][0])) / 60, lc is None
    return None, None
def pin_game(p):
    t = C.P(p['commence_time']); h, a = C.teams(p)
    for g, m in meta.items():
        if m['lg'] != p['league'] or abs((C.P(m['start']) - t).total_seconds()) > 6 * 3600: continue
        if (C.hit(m['home'], h) and C.hit(m['away'], a)) or (C.hit(m['home'], a) and C.hit(m['away'], h)): return g
    return None
out = []
for file, lab in [('ev_ledger.json', None), ('ev_pin_ledger.json', 'pin-led'), ('ev_pass_ledger.json', 'pass')]:
    for p in json.load(open(file))['picks']:
        if p.get('league') != 'NCAAB' or p.get('mk') not in ('s', 't', 'm') or p.get('status') not in ('WIN', 'LOSS', 'PUSH', 'OPEN'): continue
        lt = C.P(p['logged_at']).timestamp()
        # need collector coverage: a pass within 6 min before logging and >= 20 passes in the 2 h before
        # coverage: the collector (with Pinnacle working) was running at the pick time and for >= 60 of the 90 min before it
        if not any(lo - 60 <= lt <= hi + 240 for lo, hi in spans): continue
        covered = sum(max(0, min(hi, lt) - max(lo, lt - 5400)) for lo, hi in spans)
        if covered < 3600: continue
        g = pin_game(p)
        if g is None or (g, p['mk']) not in series: continue
        S = series[(g, p['mk'])]; before = S[S.t <= lt + 60]
        if len(before) < 1: continue
        # last CHANGE: ticks are only written on change, but the first tick of each chunk/keyframe repeats the value -> compare values
        vals = list(zip(before.t, before.v)); last_change = None
        for (t0, v0), (t1, v1) in zip(vals, vals[1:]):
            if v1 != v0: last_change = t1
        first_seen = vals[0][0]
        static = (lt - last_change) / 60 if last_change else (lt - first_seen) / 60   # if never changed since first seen: lower bound
        g2, sw = C.find(p); fc = C.fair_close(p, g2, sw) if g2 else None
        if fc is None: continue
        bst, bnever = book_static(p, lt)
        out.append(dict(book_static=bst, book_never=bnever, led=lab or ('AGREE' if p.get('agree_rule') else 'shadow'), book=p['book'], mk=p['mk'], static=static, never=last_change is None,
                        clv=fc * C.dec(float(p['price'])) - 1, alerted=bool(p.get('alerted_at')), st=p['status'], pnl=p.get('pnl')))
D = pd.DataFrame(out)
print('picks with tick coverage + archive close:', len(D)); print(D.groupby('led').size().to_dict())
for cut in (60, 120):
    D['grp'] = np.where(D.static <= 30, 'recent<=30', np.where(D.static >= cut, f'static>={cut}', 'mid'))
    g = D[D.grp != 'mid'].groupby(['led', 'grp']).clv.agg(n='size', clv='mean', pos=lambda x: (x > 0).mean()).round(3)
    print(f'\n--- static cut {cut} ---'); print(g.to_string())
    ab = D[D.led.isin(['AGREE', 'shadow']) & (D.grp != 'mid')].groupby('grp').clv.agg(['size', 'mean', 'std'])
    print('AGREE+shadow:', ab.round(3).to_dict('index'))
# lead-lag (Gemini/Nemotron critique, Dec 18): did the US book move its line more recently than Pinnacle? (needs our US-book ticks)
L = D[D.book_static.notna()].copy()
if len(L):
    L['last_mover'] = np.where(L.book_static < L.static, 'book moved last', 'pinnacle moved last')
    print('\nlead-lag (picks with a US-book timeline):'); print(L.groupby(['led', 'last_mover']).clv.agg(n='size', clv='mean').round(3).to_string())
D.to_csv('/tmp/who_moved.csv', index=False)
