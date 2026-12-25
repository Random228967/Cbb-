# Step 5b deep results breakdown (daily). Read-only. Usage: python3 research/model_study/results_breakdown.py [/tmp/od]
# Groups every graded pick by sport, market, line-gap band, book, price band, AGREE, alert time (ET), and execution status
# (real bet / verified-offered / not offered / unknown). For each group: n, win rate, units (per stake_u for real bets, else 1u),
# true-close CLV vs Pinnacle (clv_recheck.py archive + zero-band translation) with a 90% CI. Then a time-ordered holdout check of
# candidate rule changes: decide the rule on the first 70% of executable picks, score it on the last 30% (never the same rows).
import json, sys, os, datetime as dt
import numpy as np
sys.path.insert(0, os.path.dirname(__file__))
import clv_recheck as C

def et_hour(s):
    t = C.P(s) - dt.timedelta(hours=5); return t.hour
def tod(p):
    h = et_hour(p.get('alerted_at') or p['logged_at']); return 'morning <12' if h < 12 else ('midday 12-17' if h < 17 else 'late 17+')
def pband(o):
    o = float(o); return '<=-150' if o <= -150 else ('-149..-101' if o < 0 else ('+100..+149' if o < 150 else '+150+'))
def gband(p):
    g = p.get('line_gap')
    if not isinstance(g, (int, float)): return 'n/a'
    return '0-1' if g <= 1 else ('1-1.5' if g <= 1.5 else ('1.5-2' if g < 2 else '2'))
def exe(p, real, src='ev', ck={}):
    if src == 'ev' and p.get('bet'):
        c = ck.get('ev|' + p['pick_id'][3:], {})
        if c.get('placed_at') and C.P(c['placed_at']) > C.P(p['commence_time']): return 'unverified'   # Dec 25 fix: ticked after tip-off = not the pre-game pick (same rule as daily_status)
        return 'bet: line missing' if c.get('missing_at') else 'REAL bet'
    if p.get('verified') or p.get('avail') is True: return 'verified offered'
    if p.get('avail') is False or str(p.get('avail_note', '')).startswith('not') or p.get('bet_block') == 'not_offered': return 'not offered'
    return 'unverified'

def load(real, ck):
    rows = []
    for f, src in [('ev_ledger.json', 'ev'), ('ev_pin_ledger.json', 'pin'), ('ev_pass_ledger.json', 'pass'), ('ev_testbooks_ledger.json', 'tb')]:
        for p in json.load(open(f))['picks']:
            if p.get('status') not in ('WIN', 'LOSS', 'PUSH'): continue
            g, sw = C.find(p); clv = None
            if g is not None:
                fc = C.fair_close(p, g, sw)
                if fc is not None: clv = fc * C.dec(C.gprice(p)) - 1
            stake = float(p.get('stake_u') or 1) if (src == 'ev' and p.get('bet')) else 1.0
            rows.append(dict(src=src, id=p['pick_id'], t=p['logged_at'], lg=p['league'], mk=p['mk'], book=p.get('book_name') or p['book'],
                             pb=pband(C.gprice(p)), gap=gband(p), agree='AGREE' if p.get('agree_rule') else 'non-AGREE', tod=tod(p),
                             exe=exe(p, real, src, ck), win=p['status'] == 'WIN', push=p['status'] == 'PUSH', u=float(p.get('pnl') or 0) * stake, clv=clv))
    return rows

def line(label, rs):
    n = len(rs); c = np.array([r['clv'] for r in rs if r['clv'] is not None], float)
    w = sum(r['win'] for r in rs); l = sum(1 for r in rs if not r['win'] and not r['push']); u = sum(r['u'] for r in rs)
    ci = 1.645 * c.std(ddof=1) / np.sqrt(len(c)) if len(c) > 1 else float('nan')
    tag = '' if len(c) >= 30 else '  (too few to judge)'
    cs = f"{c.mean():+.1%} ±{ci:.1%} (n={len(c)})" if len(c) else 'n/a'
    print(f"  {label:22s} n={n:3d} {w}-{l} win {w / max(1, w + l):.0%} units {u:+6.2f} | CLV {cs}{tag}")

if __name__ == '__main__':
    root = sys.argv[1] if len(sys.argv) > 1 else '/tmp/od'
    ck = json.load(open('bet_checks.json'))['checks'] if os.path.exists('bet_checks.json') else {}
    real = {'ev_' + k[3:] for k, c in ck.items() if k.startswith('ev|') and c.get('placed_at')}
    R = load(real, ck)
    for title, keep in [('ALL ev-family picks (incl. phantom feed prices)', lambda r: True),
                        ('EXECUTABLE only (real bets + verified offered)', lambda r: r['exe'] in ('REAL bet', 'verified offered'))]:
        S = [r for r in R if keep(r)]
        print(f"\n=== {title}: {len(S)} graded ===")
        for dim in ['exe', 'src', 'lg', 'mk', 'gap', 'book', 'pb', 'agree', 'tod']:
            print(f" by {dim}:")
            for k in sorted({r[dim] for r in S}): line(str(k), [r for r in S if r[dim] == k])
    # Holdout: executable picks only, time-ordered
    E = sorted([r for r in R if r['exe'] in ('REAL bet', 'verified offered') and r['clv'] is not None], key=lambda r: r['t'])
    cut = int(len(E) * .7); tr, ho = E[:cut], E[cut:]
    print(f"\n=== HOLDOUT (executable, CLV known): train {len(tr)} (to {tr[-1]['t'][:10] if tr else '-'}), holdout {len(ho)} ===")
    cands = {'line gap < 2': lambda r: r['gap'] != '2', 'drop DK': lambda r: r['book'] != 'DraftKings', 'drop FD': lambda r: r['book'] != 'FanDuel',
             'morning only': lambda r: r['tod'] == 'morning <12', 'no morning': lambda r: r['tod'] != 'morning <12',
             'spreads/totals only': lambda r: r['mk'] != 'm', 'MLs only': lambda r: r['mk'] == 'm', 'AGREE only': lambda r: r['agree'] == 'AGREE',
             'NCAAB only': lambda r: r['lg'] == 'NCAAB'}
    m = lambda S: np.mean([r['clv'] for r in S]) if S else float('nan')
    print(f"  current rule (all): train CLV {m(tr):+.1%} | holdout {m(ho):+.1%} (n={len(ho)})")
    for k, f in cands.items():
        a, b = [r for r in tr if f(r)], [r for r in ho if f(r)]
        chosen = m(a) > m(tr)
        print(f"  {k:20s} train {m(a):+.1%} (n={len(a)}) {'<- picked on train' if chosen else ''} | holdout {m(b):+.1%} (n={len(b)}) vs all {m(ho):+.1%}"
              + ('' if len(b) >= 30 else '  (too few to judge)'))
