#!/bin/bash
# A manual ARGON run with a mocked live check of his three books: bash tests/argon_books_test.sh
set -e; R=$(cd "$(dirname "$0")/.." && pwd); W=$(mktemp -d); cp -r $R/auto $R/tests $R/argon_ratings.json $W/; cd $W
DAY_MS=1797949860000 NOW_MS=1797949860000 DRY=1 NO_RATINGS=1 RUN_NOW=1 ODDS_API_KEY=x node --import ./tests/argon_mock.mjs auto/argon.mjs >/dev/null
python3 - <<'P'
import json
d=json.load(open('argon_ledger.json')); P=d['picks']; assert P,'no picks'
for p in P:
    assert set(p['books3'])=={'draftkings','fanduel','fanatics'}, p
    assert p['edge']==max(y['edge'] for y in p['books3'].values()) and p['books3'][p['book']]['line']==p['line'] and p['link'].startswith('https://sportsbook.'+p['book']), p
    assert p['edge']>0.04 and p['wave']=='manual' and p['v']=='v2' and p['paper']
D=list(d['days'].values())[0]; V=D['v2']; assert V['used']<=25 and D['checks']==1 and 'now' in V and 'w1' not in V and 'w2' not in V, D
assert len({p['gid'] for p in P})==len(P) and abs(V['used']-sum(p['stake'] for p in P))<1e-6
print('PASS',[(p['selection'],p['book'],p['edge'],p['stake']) for p in P])
P
