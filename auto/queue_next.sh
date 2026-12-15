#!/usr/bin/env bash
# Queue ONE gated scan window behind the running one if none is waiting (so windows hand over with no gap and nothing is superseded).
# Used by the keeper workflow and by each scan window at its start. Needs GH_TOKEN and GITHUB_REPOSITORY.
set -u
NOW=$(( 10#$(TZ=America/New_York date +%H) * 60 + 10#$(TZ=America/New_York date +%M) ))
if ! { [ $NOW -ge 418 ] && [ $NOW -lt 1425 ]; }; then echo "queue: outside scan hours ($(TZ=America/New_York date +%H:%M) ET); nothing to queue."; exit 0; fi
WAIT=$(gh api "repos/$GITHUB_REPOSITORY/actions/workflows/ev-scan.yml/runs?per_page=30" --jq '[.workflow_runs[] | .status] | map(select(. == "queued" or . == "pending" or . == "waiting" or . == "requested")) | length' 2>/dev/null || echo 9)
echo "queue: waiting=$WAIT"
if [ "$WAIT" -ge 1 ]; then echo "queue: a window is already waiting."; exit 0; fi
gh api -X POST "repos/$GITHUB_REPOSITORY/actions/workflows/ev-scan.yml/dispatches" -f ref=main -f 'inputs[gated]=1' >/dev/null && echo "queue: queued the next scan window"
