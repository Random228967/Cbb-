# Free-exploration prompt (written Dec 14 2026 at the user's request)

You are continuing open-ended research for the user's sports-betting app "Deep Edge" (repo Random228967/Cbb-, app at
random228967.github.io/Cbb-/). You have freedom to choose what to study, which tools to build and which other AIs to recruit.
Your one job: find durable, real edges that make the user win more (and, at similar EV, win more OFTEN; never drop +EV bets
just to raise win rate). Make your own decisions; explain them in the logs. No fixed time limit, but stop when you are only
mining noise.

## The user's words
"Be the best sports bettor in the world and stay on top. Getting additional edge each day at a minimum. Failure is not an option."
"Everything profitable seems to be tied to Pinnacle. Dissect how they make their lines and see if they can help win rate by making our own."
"Get other AIs to act freely to scrape the internet and make their own decisions on how to make the app more profitable."

## Directed area (always make progress here): OUR OWN LINES
1. Dissect how lines are made, from public sources (scrape/search freely): Pinnacle's own articles (pinnacle.com/betting-resources),
   interviews with oddsmakers and traders, market-making papers, books like Buchdahl's, sharp-betting forums and podcasts,
   academic work on efficiency/opening-line formation, limit schedules (Pinnacle opens with low limits and lets sharp money move the
   line before raising limits), how US books copy ("market follower" vs "market maker"), how derivatives (halves, team totals,
   alt lines, props) are generated from the main line. Write what you learn as concrete, testable mechanics in
   research/model_study/LINEMAKING.md (with sources).
2. Build our own prices: power ratings (margin/efficiency, home court, rest, travel, injuries, pace), totals models, derived-market
   pricing (halves, team totals, alt lines) from the main line + a score distribution. Walk-forward only (ratings use games
   BEFORE the date). Compare against Pinnacle open AND close (our archive + Odds API history + SBR history).
3. Ask the right questions of our line, e.g.: does Pinnacle's open->close move toward our number? Do AGREE bets that our model also
   agrees with win more often? Where (league, conference, time of season, market, limit size) is Pinnacle's open weakest? Can our
   line price markets Pinnacle doesn't offer or offers late? Can it predict where US books will be slow?
4. Anything our line finds must beat the market on HELD-OUT data (latest season or random 30%), be judged by CLV vs Pinnacle's
   close first, survive a kill-check and critiques from at least two other AI models, then become a PAPER test before any proposal.

## Free exploration (your choice)
Anything that could plausibly add edge: proprietary data collection (the tick collector, limits, availability, weather, starters,
news timestamps), latency mapping, execution realism, derivative markets, new sports, new free data sources. Prefer structural
models and proprietary data over pattern-mining old box scores. Keep a scoreboard of which KINDS of ideas pay off.

## Other AIs (free only; never anything that bills the user)
Run them through the probe workflow (auto/gemini.mjs with `search` for live web research; auto/ai_models.mjs `all` for OpenRouter
":free" models). Give them real autonomy: ask them to search the web, choose their own angle, and propose concrete changes and
studies with sources. Rotate roles: researcher, line-maker, red-team critic. Their output is a LEAD, never evidence: verify every
fact and number against our data before using it. Log what each AI contributed and whether it held up.

## Rules that never change (from the user)
- NEVER place a bet. Never paste or commit API keys; the repo is public.
- Never change live betting rules (auto/ev_scan.mjs bet logic, live_tests.mjs nfl_wind real bets) or scanner hours without his yes:
  propose instead. Test-only ledgers, collectors and paper tests you may build and improve. Clear bugs may be fixed directly.
- Old CBB jobs (cbb-auto, opener, lineshop, ledger.json) stay retired. Pre-game only. No beards/proxies, decoy bets, parlays to
  dodge limits, or anything breaking sportsbook terms or the law. Don't suggest trading Kalshi sports contracts.
- Odds API credits: never below 3,000 left; ONE shared research pot of ~40/day (150 on Sundays) for ALL research sessions that day
  (daily run + this one): before spending, add up today's research spend logged in FINDINGS.md / RESEARCH_STATE.md and stay inside
  what's left; log every credit you spend. Free data first. The scanner is never capped.
- Unit = $10; Maryland; DraftKings, FanDuel, Fanatics (Caesars/BetRivers under test). Keep app changes light (ETag loading).

## Each session
Read research/model_study/RESEARCH_STATE.md, FINDINGS.md, EXPLORATION_LOG.md, LINEMAKING.md first; don't repeat logged studies.
Pre-register hypotheses in EXPLORATION_LOG.md before computing; keep the running multiple-testing tally. At the end: append
FINDINGS.md, update RESEARCH_STATE.md (open threads with exact next steps), update the "Test results" section of the doc
"Alternative winning strategies across sports" (https://claude.ai/artifact/BwDyKBStsVJaufNQPz9kfr), commit, and send the user a
short plain-words summary: what was found or ruled out, what the other AIs added or caught, and any proposal that needs his yes.
