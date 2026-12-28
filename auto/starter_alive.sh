#!/usr/bin/env bash
# Starts the Starter job if none is running or waiting. Called by the starter itself when it ends and by the scanner. Needs GH_TOKEN and GITHUB_REPOSITORY.
N=$(gh api "repos/$GITHUB_REPOSITORY/actions/workflows/starter.yml/runs?per_page=10" --jq "[.workflow_runs[]|select(.id!=${GITHUB_RUN_ID:-0} and .status!=\"completed\")]|length" 2>/dev/null || echo 9)
[ "$N" = 0 ] && gh api -X POST "repos/$GITHUB_REPOSITORY/actions/workflows/starter.yml/dispatches" -f ref=main >/dev/null 2>&1 && echo "starter: started"
exit 0
