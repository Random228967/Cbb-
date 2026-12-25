#!/bin/bash
# Saves early_ledger.json to main without touching any other file.
cp early_ledger.json early_seen.json /tmp/
for i in 1 2 3 4 5 6 7 8; do
  git fetch -q origin main && git reset -q --hard origin/main && cp /tmp/early_ledger.json /tmp/early_seen.json . && git add early_ledger.json early_seen.json
  git diff --cached --quiet && exit 0
  git commit -q -m "Early totals" && git push -q origin HEAD:main && exit 0; sleep $((RANDOM % 10 + 3))
done
echo "::warning::early_ledger.json not saved this time"; git fetch -q origin main && git reset -q --hard origin/main; cp /tmp/early_ledger.json /tmp/early_seen.json .
