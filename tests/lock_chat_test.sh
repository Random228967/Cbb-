#!/usr/bin/env bash
# Password lock in a chat, the save guard, and quiet logs. Works on throwaway clones with a throwaway password; never touches GitHub. bash tests/lock_chat_test.sh
set -uo pipefail; SRC=$(git rev-parse --show-toplevel); T=$(mktemp -d); trap 'rm -rf "$T"' EXIT; export HOME=$T/home; mkdir -p "$HOME"; unset LOCK_KEY_FILE RUNNER_TEMP APP_KEY; OK=0; BAD=0
ck() { if [ "$2" = 0 ]; then OK=$((OK+1)); echo "ok   $1"; else BAD=$((BAD+1)); echo "FAIL $1"; fi; }
G='git -c user.name=t -c user.email=t@t'; PW="test $(node -p 'crypto.randomUUID()')"
git clone -q --bare --single-branch "$SRC" "$T/hub.git"; B=$(git -C "$T/hub.git" symbolic-ref --short HEAD)
# the switch: lock every file
git clone -q "$T/hub.git" "$T/sw"; cd "$T/sw"; for f in $(git ls-files | grep -E "^[^/]+\.json$|^PAPER_TESTS.md$"); do cp "$SRC/$f" "$f"; done; git add -A; git rm -rqf --ignore-unmatch locktest; $G commit -qm x; node auto/lock.mjs check >/dev/null 2>&1; ck "guard fails while files are unlocked" $((! $?))
APP_KEY=$PW LOCK_KEY_FILE=$T/sk node auto/lock.mjs setup >/dev/null; git rm -rqf --ignore-unmatch locktest; git add --renormalize . ; $G commit -qm lock; node auto/lock.mjs check >/dev/null; ck "guard passes after the switch" $?; git push -q origin HEAD:"$B"
# a chat
export WRAPPED_FILE=$T/job LOCK_REPO=none/none   # never the real job
printf '#!/bin/bash\nAPP_KEY="%s" LOCK_KEY_FILE=/nope node auto/lock.mjs wrap "$1"\n' "$PW" > "$T/job"; chmod +x "$T/job"
git clone -q "$T/hub.git" "$T/chat"; cd "$T/chat"; head -c 8 real_bets.json | grep -q DELOCK1; ck "scrambled before unlocking" $?
WRAPPED_FILE=$T/job bash auto/chat_unlock.sh >/dev/null; ck "chat unlocks" $?
[ -z "$(git status --porcelain)" ]; ck "unlocking leaves nothing to commit" $?
B0=0; for f in $(git ls-files '*.json' | grep -v /) PAPER_TESTS.md; do cmp -s "$f" "$SRC/$f" || { B0=1; echo "  differs: $f"; }; done; ck "every file reads back exactly" $B0
echo '{"test":"MADEUP"}' > morning_numbers.json; git add morning_numbers.json; $G commit -qm "Morning numbers"; git push -q origin HEAD:"$B"; git -C "$T/hub.git" show "$B":morning_numbers.json | grep -q '^DELOCK1'; ck "chat saves scrambled" $?
git -C "$T/hub.git" show "$B":morning_numbers.json | grep -q MADEUP; ck "nothing readable in the save" $((! $?))
grep -rqF "$PW" "$HOME" .git/config; ck "password is not left in the chat" $((! $?)); [ "$(stat -c %a "$HOME/.deep_edge/lock_key")" = 600 ]; ck "key file is private" $?
# another chat saves a different file at the same time
git clone -q "$T/hub.git" "$T/two"; cd "$T/two"; bash auto/chat_unlock.sh >/dev/null; echo '{"b":2}' > night_numbers.json; $G commit -qam two; cd "$T/chat"; echo '{"c":3}' > early_numbers.json; $G commit -qam one; git push -q origin HEAD:"$B"; cd "$T/two"; $G pull -q --rebase origin "$B" && git push -q origin HEAD:"$B" && [ "$(cat early_numbers.json)" = '{"c":3}' ]; ck "two chats, rebase and save" $?
# a chat that forgot to unlock
git clone -q "$T/hub.git" "$T/forgot"; cd "$T/forgot"; echo '{"x":1}' > your_bets.json; $G commit -qam forgot; node auto/lock.mjs check >/dev/null 2>&1; ck "guard catches a save made without unlocking" $((! $?))
# wrong password
export HOME=$T/home2; mkdir -p "$HOME"; sed -i 's/APP_KEY="test/APP_KEY="wrong/' "$T/job"; git clone -q "$T/hub.git" "$T/w"; cd "$T/w"; WRAPPED_FILE=$T/job bash auto/chat_unlock.sh >/dev/null 2>&1; ck "wrong key stops" $((! $?)); [ -z "$(git status --porcelain)" ] && [ -z "$(git config filter.lock.clean)" ] && [ ! -e "$HOME/.deep_edge/lock_key" ]; ck "wrong key changes nothing" $?
# quiet logs
export HOME=$T/home; cd "$T/chat"; Q=$T/q; mkdir "$Q"; cp auto/lock.mjs auto/quiet.mjs "$Q"; export LOCK_KEY_FILE=$HOME/.deep_edge/lock_key
echo 'echo "PICK Over 141.5"; echo oops >&2; echo "$MY_API_KEY"; echo "::warning::w"; exit 7' > "$T/s"; MY_API_KEY=supersecret123 node "$Q/quiet.mjs" "$T/s" > "$T/o"; [ $? = 7 ]; ck "exit code kept" $?
grep -qE 'PICK|oops|supersecret' "$T/o"; ck "log shows no output" $((! $?)); node auto/lock.mjs log - < "$T/o" > "$T/r"; grep -q 'PICK Over 141.5' "$T/r" && grep -q oops "$T/r"; ck "a chat can read the log" $?; grep -q supersecret "$T/r"; ck "API keys stay out of the locked log" $((! $?))
echo 'echo one; false; echo two' > "$T/s"; node "$Q/quiet.mjs" "$T/s" > "$T/o"; [ $? = 1 ] && ! node auto/lock.mjs log - < "$T/o" | grep -q two; ck "stops at the first error like GitHub" $?
echo 'echo early; sleep 30' > "$T/s"; QUIET_EVERY_MS=500 node "$Q/quiet.mjs" "$T/s" > "$T/o" & P=$!; sleep 2; node auto/lock.mjs log - < "$T/o" | grep -q early; ck "long jobs save their log as they go" $?; kill -TERM $P; wait $P; [ $? != 0 ]; ck "a cancelled step ends" $?
echo 'sleep 60 & echo done' > "$T/s"; S=$SECONDS; node "$Q/quiet.mjs" "$T/s" > "$T/o"; [ $? = 0 ] && [ $((SECONDS-S)) -lt 10 ]; ck "a leftover background process does not hold a step" $?
echo 'echo RANANYWAY' > "$T/s"; LOCK_KEY_FILE=/nope node "$Q/quiet.mjs" "$T/s" > "$T/o"; [ $? = 1 ] && ! grep -q RANANYWAY "$T/o"; ck "no key, no run" $?
echo "PASSED $OK FAILED $BAD"; [ $BAD = 0 ]
