# Research state: pointer (Dec 28, 2026)

This repo is public, so the full handoff moved to the locked file `research_private.json` (top folder). After `bash auto/chat_unlock.sh`:

    python3 -c "import json;d=json.load(open('research_private.json'));print(d['state_md']);print(d['findings'])"

- Every daily run: read `state_md` FIRST, rewrite it at the END (keep it under ~150 lines), and add the private part of the day (records, bets, stakes, results) under `findings` by date.
- To queue a request for the next run, add it to `state_md`, not here. Never write picks, stakes, records or results in this folder: these .md files are readable by anyone.
- FINDINGS.md, EXPLORATION_LOG.md and SCOUTING_LOG.md keep methods, study results on public data, bugs and sources. Entries before Dec 28 still hold older records; moving them behind the lock waits on the user's yes.
