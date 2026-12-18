# Ledger audit (Dec 18 2026): re-grade every graded pick from its own stored score/stat and compare with its status and pnl.
# Read-only. Usage: python3 research/model_study/audit_ledgers.py  (repo root)
import json, re, collections
dec = lambda o: 1 + o / 100 if o > 0 else 1 + 100 / -o
issues = collections.defaultdict(list)
def res(margin): return 'WIN' if margin > 1e-9 else 'LOSS' if margin < -1e-9 else 'PUSH'
def pnl_of(st, price): return round(dec(price) - 1, 4) if st == 'WIN' else -1.0 if st == 'LOSS' else 0.0
def parse_score(s):
    m = re.match(r'^(.*?)\s+(\d+)\s+@\s+(.*?)\s+(\d+)\s*$', str(s or ''))
    return (int(m.group(2)), int(m.group(4))) if m else None
def game_side_margin(p, a, h):
    mk, side, L = p['mk'], p['side'], p.get('line')
    if mk == 's': return ((h - a) if side == 'home' else (a - h)) + float(L)
    if mk == 't': return (h + a - float(L)) if side == 'over' else (float(L) - h - a)
    if mk == 'm': return (h - a) if side == 'home' else (a - h)
    return None
ids = collections.Counter()
for f in ['ev_ledger.json', 'ev_pin_ledger.json', 'ev_pass_ledger.json', 'ev_testbooks_ledger.json']:
    ps = json.load(open(f))['picks']; c = collections.Counter(p['status'] for p in ps)
    for p in ps:
        ids[(f, p['pick_id'])] += 1
        st = p['status']
        if st in ('WIN', 'LOSS', 'PUSH'):
            sc = parse_score(p.get('score'))
            if not sc: issues[f].append((p['pick_id'], 'graded but no parsable score', p.get('score'))); continue
            a, h = sc
            if p['mk'] == 'm' and a == h: issues[f].append((p['pick_id'], 'tied ML score', p.get('score')))
            mg = game_side_margin(p, a, h)
            if mg is None: issues[f].append((p['pick_id'], 'unknown market', p['mk'])); continue
            want = res(mg)
            if want != st: issues[f].append((p['pick_id'], f'status {st} but score says {want}', f"{p.get('selection')} | {p.get('score')}"))
            exp = pnl_of(st, float(p['price']))
            if abs(float(p.get('pnl') or 0) - exp) > 0.011: issues[f].append((p['pick_id'], f'pnl {p.get("pnl")} expected {exp}', p.get('price')))
            if not str(p.get('matchup', '')).split(' @ ')[0][:6] in str(p.get('score', '')): issues[f].append((p['pick_id'], 'score teams differ from matchup', f"{p.get('matchup')} | {p.get('score')}"))
        elif st == 'OPEN' and p.get('score'):
            issues[f].append((p['pick_id'], 'OPEN but has a score', p.get('score')))
    print(f, dict(c))
for (f, k), n in ids.items():
    if n > 1: issues[f].append((k, f'duplicate pick_id x{n}', ''))
# props-style ledgers: result_stat vs line
for f in ['fp_ledger.json', 'props_ledger.json']:
    ps = json.load(open(f))['picks']; print(f, dict(collections.Counter(p['status'] for p in ps)))
    for p in ps:
        st = p['status']
        if st not in ('WIN', 'LOSS', 'PUSH'): continue
        v = p.get('result_stat')
        if v is None: issues[f].append((p['pick_id'] if 'pick_id' in p else p.get('player'), 'graded without result_stat', '')); continue
        want = res((v - p['line']) if p['side'] == 'Over' else (p['line'] - v))
        if want != st: issues[f].append((p.get('pick_id') or p.get('player'), f'status {st} but stat {v} vs {p["side"]} {p["line"]} says {want}', p.get('mk')))
        price = (p.get('mine') or {}).get('price') if isinstance(p.get('mine'), dict) else None
        price = price or (p.get('best') or {}).get('price') or p.get('price')
        if price is not None and abs(float(p.get('pnl') or 0) - pnl_of(st, float(price))) > 0.011:
            issues[f].append((p.get('pick_id') or p.get('player'), f'pnl {p.get("pnl")} expected {pnl_of(st, float(price))} at {price}', ''))
# live tests
ps = json.load(open('live_tests_ledger.json'))['picks']; print('live_tests', dict(collections.Counter((p['test'], p['status']) for p in ps)))
for p in ps:
    if p['status'] not in ('WIN', 'LOSS', 'PUSH') or not p.get('score'): continue
    m = re.match(r'^\D*?(\d+)\s*-\s*(\d+)', str(p['score']))
    if p['test'] == 'nhl_goalie' and m:
        a, h = int(m.group(1)), int(m.group(2))   # "away-home" assumed; checked against the selection below
        team = p['selection'].replace(' ML', ''); home = p['game'].split(' @ ')[1]
        won = (h > a) if team == home else (a > h)
        if (p['status'] == 'WIN') != won: issues['live_tests'].append((p['pick_id'], f"status {p['status']} vs score {p['score']} ({p['game']}, {p['selection']})", ''))
print('\n==== ISSUES ====')
for f, L in issues.items():
    print(f'\n{f}: {len(L)}')
    for x in L[:40]: print('  ', x)
if not issues: print('none')
