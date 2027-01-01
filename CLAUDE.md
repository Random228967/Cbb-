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

## Every real bet: on Picks, with an alert (user rule, Jan 1 2027; overrides every older rule)
- Every real-money bet (any stake, any tab, boosts included) must show on Picks while it is time to bet it, and must send a phone alert. No exceptions for a new bet type. This replaces the Dec 30 request to keep night-before totals off Picks.
- "Time to bet it": a boost with a later `bet_from` joins Picks, and alerts, at that time. Paper picks never do either.
- Picks is built by `nuBetItems()` and `nuCollect()` in `index.html`. The safety net is `unsent()` in `auto/health.mjs`: every 30 minutes it alerts any open Totals bet or boost that has no delivered alert. Adding a real bet type means adding it to both, with a test.
- If a chat already alerted him about a boost, set `alerted_at` on that token in `bonus_today.json` so he is not alerted twice.

## Going live
- Standing permission from the user (Dec 31 2026): once the tests pass, push app changes he asked for to `main` without asking first. Then tell him what changed and the new version number.

## Bonus and boost picks: Gemini committee (user, Jan 1 2027)
Whenever he asks you to select a bet for a bonus or boost (bonus bet, profit boost, bet reset, promo), decide it with Gemini before you recommend anything.
1. Work out your own best use first: real prices, no-vig win chance, boosted EV, the promo's terms, and the bets he already has.
2. Send Gemini the promo terms, candidates, numbers, and your pick with your reasons. Tell it to be contrarian: attack the pick, name the strongest alternative, and agree only if it can't beat the pick.
3. Check its claims against real data, then answer or change the pick. Keep going back and forth until you both agree on one use. "No bet" is a valid answer. Never claim agreement Gemini did not give, and don't cave just to finish.
4. Tell him the agreed bet, the price, Gemini's best objection, and what changed because of it. If Gemini can't be reached or time runs out before you agree, say so and give both views.

How to ask it privately (this repo is public):
- After unlocking, write the prompt to `committee_prompt.json` in the top folder (plain text is fine; that name keeps it scrambled in git). Never use `auto/*.txt` for this: those files are readable.
- Commit, run `node auto/lock.mjs check`, and push to `main`. Then run `probe.yml` on `main` with `script=gemini.mjs` and `args=../committee_prompt.json search`. Read the reply with `node auto/lock.mjs log <run id>`.
- Gemini remembers nothing between calls, so put the whole debate so far in each round's prompt. Delete the file when done.
- Never send it keys, his friend's picks or the NBL spreadsheet.
