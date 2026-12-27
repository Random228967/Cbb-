#!/usr/bin/env bash
# Opens the locked files in a chat's own copy of the repo. Run once, right after cloning and before reading or saving any record or pick file: bash auto/chat_unlock.sh
# How: makes a one-time key pair here, asks the "Chat key" job for the file key encrypted to it, and turns on the git filter. The password never leaves GitHub.
# The file key stays in ~/.deep_edge (outside the repo). Never print it, commit it or send it anywhere.
set -euo pipefail; umask 077
cd "$(git rev-parse --show-toplevel)"; R=${LOCK_REPO:-Random228967/Cbb-}; D=$HOME/.deep_edge; mkdir -p "$D"; export LOCK_KEY_FILE=$D/lock_key
if [ ! -s "$LOCK_KEY_FILE" ]; then
  T=$(mktemp -d); trap 'rm -rf "$T"' EXIT; ID=$(node -p 'crypto.randomUUID()')
  PUB=$(node -e 'const c=require("crypto"),k=c.generateKeyPairSync("rsa",{modulusLength:3072});require("fs").writeFileSync(process.argv[1],k.privateKey.export({type:"pkcs8",format:"der"}));console.log(k.publicKey.export({type:"spki",format:"der"}).toString("base64"))' "$T/priv")
  if [ -n "${WRAPPED_FILE:-}" ]; then "$WRAPPED_FILE" "$PUB" > "$T/log"   # tests only: a stand-in for the job
  else
    gh api -X POST "repos/$R/actions/workflows/chat-key.yml/dispatches" -f ref=main -f "inputs[id]=$ID" -f "inputs[pub]=$PUB" >/dev/null; RUN=
    for i in $(seq 1 40); do sleep 4; RUN=$(gh api "repos/$R/actions/workflows/chat-key.yml/runs?per_page=20" --jq ".workflow_runs[]|select(.display_title==\"chat key $ID\" and .status==\"completed\")|.id"); [ -n "$RUN" ] && break; done
    [ -n "$RUN" ] || { echo "The Chat key job did not finish in time. Nothing was changed."; exit 1; }
    gh api "repos/$R/actions/jobs/$(gh api "repos/$R/actions/runs/$RUN/jobs" --jq '.jobs[0].id')/logs" > "$T/log"
  fi
  node -e 'const c=require("crypto"),fs=require("fs"),m=[...fs.readFileSync(process.argv[1],"utf8").matchAll(/WRAPPED\.([A-Za-z0-9+\/=]+)/g)].pop();if(!m){console.error("No key in the job log. Is APP_KEY set?");process.exit(1)}const k=c.privateDecrypt({key:fs.readFileSync(process.argv[2]),format:"der",type:"pkcs8",padding:c.constants.RSA_PKCS1_OAEP_PADDING,oaepHash:"sha256"},Buffer.from(m[1],"base64"));if(k.length!==64)process.exit(1);fs.writeFileSync(process.argv[3],k,{mode:0o600})' "$T/log" "$T/priv" "$LOCK_KEY_FILE"
fi
node auto/lock.mjs setup || { rm -f "$LOCK_KEY_FILE"; echo "The saved key did not open the files, so it was removed. Run this again."; exit 1; }
