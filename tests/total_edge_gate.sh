#!/bin/bash
# Dec 31 2026 rule: a men's college total needs a 4% edge at every book. Runs a copy of the scanner on mocked games: bash tests/total_edge_gate.sh
R=$(cd "$(dirname "$0")/.." && pwd); bad=0
# name | book with the soft line | its Over price in the free feed | its live price (blank = same) | Pinnacle total | expected bet
while IFS='|' read -r n b pr lp pl want su; do W=$(mktemp -d); cp -r $R/auto $R/tests $W/; cd $W; rm -f /tmp/oa_cache_* /tmp/ev_sent_alerts.json
  python3 - "$W" "$b" "$pr" "$lp" <<'P'
import sys; f='tests/scanner_mock.mjs'; s=open(f).read()
def r(a,b):
    global s; assert s.count(a)>=1,a; s=s.replace(a,b,1)
W,b,pr=sys.argv[1:4]
r("/tmp/scanner_test_state.json",W+"/st.json")
if b=='draftkings':
    r("[[1968,FDL],[68,OTH]","[[1968,OTH],[68,FDL]"); s=s.replace("key:'fanduel'","key:'draftkings'")
r("total:total(l,-110,-110)","total:total(l,l===FDL?%s:-110,-110)"%pr)
r("point:sd,price:-110}","point:sd,price:%s}"%(sys.argv[4] or pr))
open(f,'w').write(s)
P
  PL=$pl GITHUB_REPOSITORY=a/b GITHUB_TOKEN=x ODDS_API_KEY=x node --import ./tests/midday.mjs --import ./tests/scanner_mock.mjs auto/ev_scan.mjs > out.txt 2>&1
  node tests/open_state.mjs st.json; G=$(python3 -c "
import json,base64;p=[x for x in json.loads(base64.b64decode(json.load(open('st.json'))['files']['ev_ledger.json']['c']))['picks'] if x['mk']=='t']
print(p[0].get('bet') if p else 'nopick', '|', 'stake', p[0].get('stake_u') if p else None, '|', [(x['book'],x['price'],round(x['ev'],3),x.get('pin_ev') and round(x['pin_ev'],3),x.get('bet_block'),x.get('edge_at_alert')) for x in p])")
  [ "${G%% |*}" = "$want" ] && { [ -z "$su" ] || [[ "$G" == *"stake $su |"* ]]; } && echo "PASS $n: $G" || { echo "FAIL $n (want $want): $G"; tail -15 out.txt; bad=1; }
  cd $R; rm -rf "$W"
done <<'T'
FanDuel about 3%, not bet and not checked|fanduel|-115||150.5|None
DraftKings about 3%, not bet and not checked|draftkings|-115||150.5|None
FanDuel 5%+, half bet (Jan 1)|fanduel|-110||150.5|True|0.5
DraftKings 5%+, half bet|draftkings|-110||150.5|True|0.5
FanDuel 5% in the feed, 3% live|fanduel|-110|-115|150.5|None
DraftKings 5% in the feed, 3% live|draftkings|-110|-115|150.5|None
Under 6%, half bet|fanduel|-110||150.5|True|0.5
6%+: bigger size is off, half bet|fanduel|-104||150.5|True|0.5
6%+ in the feed, 5% live: half bet|fanduel|-104|-110|150.5|True|0.5
T
exit $bad
