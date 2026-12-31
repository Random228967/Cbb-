# Password lock: do this first
The record and pick files (every `.json` in the top folder, and `PAPER_TESTS.md`) are scrambled in git. After cloning, before reading or saving any of them:

    bash auto/chat_unlock.sh

Then work normally: git scrambles them again when you commit. If it fails, stop and tell the user; never save one of these files from a copy that isn't unlocked.
- Job logs are scrambled too. Read one with `node auto/lock.mjs log <run id>`.
- This repo is public. Never print, commit or send the file key (`~/.deep_edge`), and never put picks, stakes or results in commit messages, workflow inputs, run names or unlocked files.

## One-tap bet logger
- `log-bet.yml` -> `auto/log_bet.mjs` adds bets to `real_bets.json` from the text of a sportsbook screen his iPhone Shortcut sends. Those rows have `source: "one tap"` and a `bet_id`.
- When you add bets from a screen recording or history, match on `bet_id` first, then book + date + stake + odds. Update the existing row; never add the same bet twice. Copy the `bet_id` in when you can read it.
- Screens it could not read wait in `bet_inbox.json`. When he asks, or when you next update his bets, read those texts, add the bet by hand and set `done: true`. Never guess a number: ask him.
- It never places a bet.

## Going live
- Standing permission from the user (Dec 31 2026): once the tests pass, push app changes he asked for to `main` without asking first. Then tell him what changed and the new version number.
