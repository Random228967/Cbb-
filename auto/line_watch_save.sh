#!/bin/bash
# Saves line_watch_full.json (locked) and line_watch.json (lines only, readable) to main without touching any other file.
cp line_watch_full.json /tmp/lw.json
for i in 1 2 3 4 5 6 7 8; do
  git fetch -q origin main && git reset -q --hard origin/main && cp /tmp/lw.json line_watch_full.json && python3 auto/line_watch_public.py && git add line_watch_full.json line_watch.json
  git diff --cached --quiet && exit 0
  git commit -q -m "Early-line watcher (paper)" && git push -q origin HEAD:main && exit 0; sleep $((RANDOM % 10 + 3))
done
echo "::warning::line_watch.json not saved this time"; git fetch -q origin main && git reset -q --hard origin/main; cp /tmp/lw.json line_watch_full.json
