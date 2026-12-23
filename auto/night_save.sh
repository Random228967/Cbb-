#!/bin/bash
# Saves night_ledger.json to main without touching any other file.
cp night_ledger.json night_seen.json /tmp/
for i in 1 2 3 4 5 6 7 8; do
  git fetch -q origin main && git reset -q --hard origin/main && cp /tmp/night_ledger.json /tmp/night_seen.json . && git add night_ledger.json night_seen.json
  git diff --cached --quiet && exit 0
  git commit -q -m "Night-before totals" && git push -q origin HEAD:main && exit 0; sleep $((RANDOM % 10 + 3))
done
echo "::warning::night_ledger.json not saved this time"; git fetch -q origin main && git reset -q --hard origin/main; cp /tmp/night_ledger.json /tmp/night_seen.json .
