# Recompute closing-line value (vs Pinnacle's TRUE close from our odds-data archive) for every graded pick, with the Dec 15 zero-band
# spread translation. Why (Dec 18): (1) picks logged before the Dec 16 Action Network switch kept a stale "close" (last seen 9-11 h before
# tip) because their SportsbookReview game ids vanished; (2) CLV on zero-crossing spreads was inflated by the old translation.
# Read-only on the ledgers. Usage: python3 research/model_study/clv_recheck.py [/tmp/od]   -> prints per-ledger CLV old vs recomputed.
import json, glob, re, sys, datetime as dt
import numpy as np
ROOT = sys.argv[1] if len(sys.argv) > 1 else '/tmp/od'
imp = lambda o: -o / (-o + 100) if o < 0 else 100 / (o + 100)
dec = lambda o: 1 + o / 100 if o > 0 else 1 + 100 / -o
SL = {'NCAAB': {'s': .033, 't': .026}, 'NBA': {'s': .030, 't': .022}}
def norm(x):
    n = str(x or '').lower(); n = re.sub(r"['’.]", '', n).replace('&', ' and '); n = re.sub(r'[^a-z0-9 ]', ' ', n)
    n = re.sub(r'\b(saint|state|st)\b', 'st', n); return re.sub(r'\s+', ' ', n).strip()
def hit(a, b):
    x, y = norm(a), norm(b); return len(x) >= 3 and len(y) >= 3 and (x == y or x.startswith(y + ' ') or y.startswith(x + ' '))
def effD(a, b):
    d = b - a; lo, hi = min(a, b), max(a, b); ov = max(0.0, min(hi, .5) - max(lo, -.5)); return np.sign(d) * (abs(d) - ov)
P = lambda s: dt.datetime.fromisoformat(str(s).replace('Z', '+00:00'))
arch = []
for f in sorted(glob.glob(f'{ROOT}/pinnacle/*/*/*.json')):
    G = json.load(open(f)).get('games', {})
    for g in (G.values() if isinstance(G, dict) else G):
        if g.get('close'): arch.append(g)
def teams(p):
    if p.get('home') and p.get('away'): return p['home'], p['away']
    a, _, h = str(p.get('matchup', '')).partition(' @ '); return h, a
def find(p):
    t = P(p['commence_time']); ph, pa = teams(p)
    for g in arch:
        if g['lg'] != p['league'] or abs((P(g['start']) - t).total_seconds()) > 6 * 3600: continue
        if hit(g['home'], ph) and hit(g['away'], pa): return g, False
        if hit(g['home'], pa) and hit(g['away'], ph): return g, True
    # same start (+-20 min) and ONE team matches, unique -> accept (school-name variants like 'UConn' / 'Connecticut')
    c = [(g, hit(g['home'], pa) or hit(g['away'], ph)) for g in arch if g['lg'] == p['league'] and abs((P(g['start']) - t).total_seconds()) <= 1200
         and (hit(g['home'], ph) or hit(g['away'], pa) or hit(g['home'], pa) or hit(g['away'], ph))]
    return c[0] if len(c) == 1 else (None, None)
def fair_close(p, g, swap):
    c = g['close']; mk = p['mk']; side = p['side']
    if mk == 'm':
        e = c.get('m');
        if not e: return None
        ph = imp(e[0]) / (imp(e[0]) + imp(e[1])); ph = 1 - ph if swap else ph
        return ph if side == 'home' else 1 - ph
    e = c.get(mk)
    if not e: return None
    L = float(p['line'])
    if mk == 's':
        hl, hp, ap = (-e[0], e[2], e[1]) if swap else (e[0], e[1], e[2])    # Pinnacle home line in OUR home/away orientation
        Lh = L if side == 'home' else -L                                     # our bet's line as a home line
        pa = imp(hp) / (imp(hp) + imp(ap)); d = Lh - hl
        if abs(d) > 1e-9:
            sl = SL.get(p['league'], {}).get('s')
            if sl is None or abs(d) > 3 + 1e-9: return None
            pa = pa + sl * effD(hl, Lh)
        return pa if side == 'home' else 1 - pa
    po = imp(e[1]) / (imp(e[1]) + imp(e[2])); d = L - e[0]
    if abs(d) > 1e-9:
        sl = SL.get(p['league'], {}).get('t')
        if sl is None or abs(d) > 3 + 1e-9: return None
        po = po - sl * d
    return po if side == 'over' else 1 - po
def gprice(p):
    # the price the pick is graded at: your bet slip for real bets, the live-checked price for test books, else the logged price
    if p.get('bet') and isinstance(p.get('slip_price'), (int, float)): return float(p['slip_price'])
    if p.get('engine') == 'test-books' and isinstance(p.get('live_price'), (int, float)): return float(p['live_price'])
    return float(p['price'])
def run(file, filt=lambda p: True, label=None):
    ps = [p for p in json.load(open(file))['picks'] if p.get('status') in ('WIN', 'LOSS', 'PUSH') and filt(p)]
    old, new, n_nf = [], [], 0
    for p in ps:
        g, sw = find(p)
        if g is None: n_nf += 1; continue
        f = fair_close(p, g, sw)
        if f is None: continue
        new.append(f * dec(gprice(p)) - 1)
        old.append(p['pin_clv_ev'] if isinstance(p.get('pin_clv_ev'), (int, float)) else np.nan)
        p['_clv2'] = new[-1]
    o = np.array(old, float); n = np.array(new, float)
    print(f"{label or file:34s} graded {len(ps):3d} | archive match {len(n):3d} (no match {n_nf}) | CLV old {np.nanmean(o):+.4f} -> recomputed {n.mean() if len(n) else float('nan'):+.4f} | beat close {(n > 0).mean() if len(n) else float('nan'):.0%}")
    return ps
if __name__ == '__main__':
    ck = json.load(open('bet_checks.json'))['checks'] if __import__('os').path.exists('bet_checks.json') else {}
    real = {'ev_' + k[3:] for k, c in ck.items() if k.startswith('ev|') and c.get('placed_at')}
    run('ev_ledger.json', lambda p: bool(p.get('agree_rule')), 'ev AGREE-tagged')
    run('ev_ledger.json', lambda p: p['pick_id'] in real, 'REAL bets (ticked placed)')
    run('ev_ledger.json', lambda p: not p.get('agree_rule'), 'ev other shadow')
    run('ev_pin_ledger.json', label='pin-led')
    run('ev_pass_ledger.json', label='pass')
    run('ev_testbooks_ledger.json', label='test books')
