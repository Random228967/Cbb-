#!/bin/bash
# One-tap bet logger, the saver: a throwaway copy of the repo with made-up bets, a made-up password and a local "GitHub". bash tests/log_bet_test.sh
set -u; SRC=$(cd "$(dirname "$0")/.." && pwd); T=$(mktemp -d); export RUNNER_TEMP=$T/k LOCK_KEY_FILE=$T/k/.lock_key DRY=1; mkdir -p $T/k; ok=0; bad=0
ck(){ if eval "$2"; then ok=$((ok+1)); echo "ok   $1"; else bad=$((bad+1)); echo "FAIL $1"; fi; }
git init -q --bare -b main $T/o.git; git init -q -b main $T/w; cd $T/w; git config user.name t; git config user.email t@t; mkdir auto; cp $SRC/auto/{promo_text,bet_text,log_bet,lock,push_lib,credits}.mjs auto/ 2>/dev/null; cp $SRC/.gitattributes .
echo '{"note":"x","bets":[]}' > real_bets.json; echo '{"checks":{}}' > bet_checks.json
cat > $T/ev.py <<'P'
import json,sys
n=sys.argv[2]; t="My Activity\nBetting Groups\nUnder 7.5 | +104\nTest Player Points O/U\nOpen\nWager: $15.00 | To Pay: $30.60\nBet ID: DK6394000000000000%s\nPlaced: Dec 28, 2026, 9:01:00 AM"%n
if n=='pp': t="DraftKings\nNBA 30% Profit Boost\nStraight bets\nMax bet $25"
if n=='xx': t="Weather\nZEBRATEXT 41"
json.dump({"inputs":{"text":t}},open(sys.argv[1],'w'))
P
git remote add origin $T/o.git; git -c filter.lock.clean=cat -c filter.lock.required=false add -A; git commit -qm a; git push -q origin main
run(){ python3 $T/ev.py $T/e$1.json $1; (cd ${2:-$T/w}; GITHUB_EVENT_PATH=$T/e$1.json node auto/log_bet.mjs > $T/out$1 2>&1); }
run 01; rc=$?; ck "refuses to save while the bet file is readable" '[ $rc -ne 0 ] && grep -q "not locked" $T/out01'
APP_KEY=made-up-pass-1234 node auto/lock.mjs setup >/dev/null 2>&1; git add --renormalize . ; git commit -qm lock; git push -q origin main
run 01; ck "first bet saved" 'grep -q "1 bet logged" $T/out01'; run 01; ck "same screen again adds nothing" 'grep -q "Already logged" $T/out01'
run xx; ck "unreadable screen kept for checking" 'grep -q "Could not read" $T/outxx && git cat-file blob origin/main:bet_inbox.json | grep -q ^DELOCK1'
run pp; ck "promos page saved, locked, no bet added" 'grep -q "1 new bonus read from DraftKings" $T/outpp && git cat-file blob origin/main:bonus_inbox.json | grep -q ^DELOCK1 && ! grep -q "30%" real_bets.json'
for i in 1 2 3 4; do git clone -q -c filter.lock.clean="node auto/lock.mjs clean" -c filter.lock.smudge="node auto/lock.mjs smudge" -c filter.lock.required=true $T/o.git $T/c$i; git -C $T/c$i config user.name t; git -C $T/c$i config user.email t@t; done
for i in 1 2 3 4; do run 1$i $T/c$i & done; wait
git fetch -q; git reset -q --hard origin/main; ck "4 taps at the same moment: all saved" '[ "$(node -e "console.log(JSON.parse(require(\"fs\").readFileSync(\"real_bets.json\")).bets.length)")" = 5 ]'
ck "bets on GitHub are scrambled" 'git cat-file blob origin/main:real_bets.json | grep -q ^DELOCK1 && ! git cat-file blob origin/main:real_bets.json | grep -q "Test Player"'
ck "nothing about the bet in commit messages" '! git log --format=%B | grep -qiE "test player|15|under"'
echo "PASSED $ok FAILED $bad"; [ $bad = 0 ] || tail -5 $T/out*; rm -rf $T; [ $bad = 0 ]
