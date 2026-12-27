#!/bin/bash
# The real scanner on mocked games: still checks prices live just above the credit limit, spends nothing below it. bash tests/credit_floor_scan.sh
R=$(cd "$(dirname "$0")/.." && pwd); F=$(cd $R && node -e "import('./auto/credits.mjs').then(m=>console.log(m.BET_FLOOR))"); bad=0
for c in "$((F+100)) yes" "$((F-10)) no"; do set -- $c; W=$(mktemp -d); cp -r $R/auto $R/tests $W/; cd $W; rm -f /tmp/oa_cache_* /tmp/ev_sent_alerts.json
  sed -i "s#/tmp/scanner_test_state.json#$W/st.json#; s/'x-requests-remaining':'[0-9]*'/'x-requests-remaining':'$1'/g" tests/scanner_mock.mjs
  GITHUB_REPOSITORY=a/b GITHUB_TOKEN=x ODDS_API_KEY=x timeout 60 node --import ./tests/scanner_mock.mjs auto/ev_scan.mjs > out.txt 2>&1
  N=$(node -p "JSON.parse(require('fs').readFileSync('st.json')).oa"); [ "$N" -gt 0 ] && G=yes || G=no
  [ $G = $2 ] && echo "PASS $1 credits left: live checks = $G ($N)" || { echo "FAIL $1 credits left: live checks = $G ($N)"; tail -5 out.txt; bad=1; }; cd $R; rm -rf "$W"
done; exit $bad
