#!/bin/bash
# Runs the Picks scanner on the same mocked games with and without ARGON's files, and ARGON with and without the Picks files. Results must be identical.
set -e; R=$(cd "$(dirname "$0")/.." && pwd); W=$(mktemp -d); mkdir $W/with $W/without
for d in with without; do cp -r $R/auto $R/tests $W/$d/; done; cp $R/argon_*.json $W/with/; rm -f $W/without/auto/argon.mjs
pick(){ (cd $W/$1; rm -f /tmp/scanner_test_state.json /tmp/oa_cache_* /tmp/ev_sent_alerts.json; GITHUB_REPOSITORY=a/b GITHUB_TOKEN=x ODDS_API_KEY=x node --import ./tests/scanner_mock.mjs auto/ev_scan.mjs >/dev/null 2>&1; node $R/tests/open_state.mjs /tmp/scanner_test_state.json; python3 -c "
import json,base64
f=json.load(open('/tmp/scanner_test_state.json'))['files']
print(sorted((n,[[p.get(k) for k in('pick_id','selection','price','fair_p','ev','pin_ev','bet','stake_u','bet_block')] for p in json.loads(base64.b64decode(c['c'])).get('picks',[])]) for n,c in f.items() if n.endswith('ledger.json')), 'argon' in str(sorted(f)))"); }
pick with > $W/p1; pick without > $W/p2; cat $W/p1 | cut -c1-260; cmp $W/p1 $W/p2 && echo "PASS Picks scanner identical with and without ARGON"
arg(){ (cd $W; rm -rf a; mkdir a; cp -r $R/auto $R/tests $R/argon_ratings.json a/; cd a; [ $1 = 1 ] && cp $R/ev_*.json $R/bet_checks.json $R/fp_ledger.json . ; DAY_MS=1797949860000 NOW_MS=1797949860000 DRY=1 NO_RATINGS=1 node --import ./tests/argon_mock.mjs auto/argon.mjs >/dev/null; python3 -c "import json;print([[p[k] for k in('selection','price','edge','stake')] for p in json.load(open('argon_ledger.json'))['picks']])"); }
arg 1 > $W/a1; arg 0 > $W/a2; cat $W/a1; cmp $W/a1 $W/a2 && echo "PASS ARGON identical with and without the Picks files"
