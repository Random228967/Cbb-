#!/bin/bash
# Dec 26 bug: one sport's failed Pinnacle request switched off the half-unit bets of EVERY sport. Runs a copy of the scanner on mocked games: bash tests/small_bet_gate.sh
# Hockey feed down -> the college bet still goes out. College feed down -> it is held (then "not on Pinnacle" proves nothing).
R=$(cd "$(dirname "$0")/.." && pwd); bad=0
for c in "19 True" "4 None"; do set -- $c; W=$(mktemp -d); cp -r $R/auto $R/tests $W/; cd $W; rm -f /tmp/oa_cache_* /tmp/ev_sent_alerts.json
  python3 - "$W" <<'P'
import sys; f='tests/scanner_mock.mjs'; s=open(f).read()
def r(a,b):
    global s; assert s.count(a)>=1,a; s=s.replace(a,b,1)
r("/tmp/scanner_test_state.json",sys.argv[1]+"/st.json")
r("if(u.includes('/leagues?all'))return R(200,[{id:9,name:'NCAA'}]);","if(u.includes('/leagues?all')){const sp=u.split('/sports/')[1].split('/')[0];return sp===process.env.BADSPORT?R(503,null):R(200,sp==='4'?[{id:9,name:'NCAA'}]:[]);}")
r("name:'Butler'},{alignment:'away',name:'Drake'","name:'Purdue'},{alignment:'away',name:'Iowa'")
r("{games:[{id:1,","{games:[{id:2,start_time:S,status:'scheduled',home_team_id:3,away_team_id:4,teams:[{id:3,full_name:'Purdue Boilermakers',location:'Purdue'},{id:4,full_name:'Iowa Hawkeyes',location:'Iowa'}],markets:{}},{id:1,")
open(f,'w').write(s)
P
  BADSPORT=$1 GITHUB_REPOSITORY=a/b GITHUB_TOKEN=x ODDS_API_KEY=x node --import ./tests/midday.mjs --import ./tests/scanner_mock.mjs auto/ev_scan.mjs > out.txt 2>&1
  node tests/open_state.mjs st.json; G=$(python3 -c "import json,base64; print(json.loads(base64.b64decode(json.load(open('st.json'))['files']['ev_ledger.json']['c']))['picks'][0].get('bet'))")
  [ "$G" = "$2" ] && echo "PASS sport $1 feed down: college bet = $G" || { echo "FAIL sport $1 feed down: college bet = $G, expected $2"; bad=1; }
  cd $R; rm -rf "$W"
done; exit $bad
