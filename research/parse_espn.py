#!/usr/bin/env python3
"""Flatten ESPN core-odds records (odds-data branch) into one row per game with open/close lines.
usage: parse_espn.py <odds-data dir> <out.csv>
Spread is from the HOME side (negative = home favored), matching sportsbook display.
"""
import csv, glob, gzip, json, sys

src, out = sys.argv[1], sys.argv[2]


def am(x):
    try:
        s = str(x).strip().replace('+', '')
        if s.upper() in ('EVEN', 'EV'): return 100.0
        if s.upper() in ('PK', 'PICK'): return 0.0
        return float(s)
    except Exception:
        return None


def pick(it):
    """prefer DraftKings, then ESPN BET, then anything with open/close"""
    order = ['DraftKings', 'ESPN BET', 'Caesars Sportsbook', 'consensus']
    full = [i for i in it if (i.get('homeTeamOdds') or {}).get('open')]
    pool = full or it
    for name in order:
        for i in pool:
            if (i.get('provider') or {}).get('name') == name: return i
    return pool[0] if pool else None


rows = []
for f in sorted(glob.glob(f'{src}/espn/*.jsonl.gz')):
    for line in gzip.open(f, 'rt'):
        if not line.strip(): continue
        g = json.loads(line)
        it = pick(g.get('odds') or [])
        h, a = g['home'], g['away']
        r = {'day': g['day'], 'id': g['id'], 'neutral': int(g.get('neutral', False)), 'conf_game': int(g.get('conf', False)),
             'home': h.get('name'), 'away': a.get('name'), 'home_id': h.get('id'), 'away_id': a.get('id'),
             'home_score': h.get('score'), 'away_score': a.get('score'), 'provider': None}
        if it:
            ho, ao = it.get('homeTeamOdds') or {}, it.get('awayTeamOdds') or {}
            r['provider'] = (it.get('provider') or {}).get('name')
            for k in ('open', 'close'):
                hk, ak = ho.get(k) or {}, ao.get(k) or {}
                r[f'{k}_spread'] = am((hk.get('pointSpread') or {}).get('american') or (hk.get('pointSpread') or {}).get('alternateDisplayValue'))
                r[f'{k}_spread_price'] = am((hk.get('spread') or {}).get('american'))
                r[f'{k}_away_spread_price'] = am((ak.get('spread') or {}).get('american'))
                r[f'{k}_ml_home'] = am((hk.get('moneyLine') or {}).get('american'))
                r[f'{k}_ml_away'] = am((ak.get('moneyLine') or {}).get('american'))
                tot = it.get(k) or {}
                r[f'{k}_total'] = am((tot.get('total') or {}).get('american') or (tot.get('total') or {}).get('alternateDisplayValue'))
                r[f'{k}_over_price'] = am((tot.get('over') or {}).get('american'))
                r[f'{k}_under_price'] = am((tot.get('under') or {}).get('american'))
            if r.get('close_spread') is None and it.get('spread') is not None: r['close_spread'] = float(it['spread'])
            if r.get('close_total') is None and it.get('overUnder') is not None: r['close_total'] = float(it['overUnder'])
        rows.append(r)

keys = sorted({k for r in rows for k in r}, key=lambda k: (k not in ('day', 'id'), k))
with open(out, 'w', newline='') as fh:
    w = csv.DictWriter(fh, fieldnames=keys); w.writeheader(); w.writerows(rows)
n = len(rows)
cnt = lambda k: sum(1 for r in rows if r.get(k) is not None)
print(f'{n} games | open spread {cnt("open_spread")} | close spread {cnt("close_spread")} | open total {cnt("open_total")} | close total {cnt("close_total")} | open ML {cnt("open_ml_home")}')
