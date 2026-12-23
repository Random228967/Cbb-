# Idea contest: Claude vs Gemini (user-approved Dec 23, 2026)
Runs inside the daily research run. Data keeps score, not argument. Paper only: nothing here changes a live rule, stake or alert.
Players: claude = one helper agent started fresh for this job (not the agent running the research). gemini = auto/gemini.mjs through probe.yml.
The agent running the research is the referee. It never edits an entry and never awards points except through contest.py.

## Each run (about 8 Gemini calls at most; they count toward the ~20 a run)
1. BRIEF. One public-safe page, the same for both: sports in season, free data we hold, records with n and CLV, ruled-out list in short form, the scoreboard
   (`python3 research/contest/contest.py brief`) and why each player's last ideas failed. Never include keys, the friend's picks or the NBL spreadsheet: the repo is public.
2. BLIND ENTRIES. Each player gives 3 ideas in the JSON form below without seeing the other's. Save Claude's entries to a file outside the repo BEFORE reading Gemini's.
3. NEW-IDEA CHECK. Search FINDINGS.md, EXPLORATION_LOG.md and the project's lessons_learned.md. A repeat is thrown out (repeat, -1). Check every named source really exists and
   says what is claimed (false_claim, -2 if not). Each player's best surviving idea is its finalist, chosen by that player.
4. ATTACK. Finalists are labelled A and B at random. Each player attacks the other's: is the price real and bettable, is the sample big enough, look-ahead, already priced in?
   One reply each: defend, fix or drop. A flaw counts (flaw, +2) only when the referee confirms it with data, code or a primary source.
5. PREDICT. Both players give a % chance that EACH finalist passes its first test, before any result. Log with contest.py predict.
6. ONE TEST. Write the rule in EXPLORATION_LOG.md first, then test the stronger finalist on data it was not built from. This IS the run's one new idea and
   adds to the running tally. The other waits in the queue; it must be tested within 7 days or dropped. If it is close, the points leader's idea goes first.
   Too little data to test yet = "waiting", 0 points, and collect it.
7. SCORE with contest.py. first_test (+3) = passed the pre-written rule on held-out data. paper_pass (+10) = 100+ graded paper picks with better log loss or Brier than the market
   AND positive average CLV. Ties are broken by the lower Brier score on predictions. Winning a debate is worth nothing.
8. SLUMP RULE. No points in 14 days: that player must change sport, data source or method, and say which.

If Gemini does not answer (quota or errors), run only Claude's entries, mark the night "no contest", and award no points.
Two rounds of argument at most. If both agree at once, say so in the report: quick agreement is a warning sign, not proof.

## Entry form (JSON list of exactly 3)
{"title","sport_market","why_market_misses_it","free_data","url","timing_vs_line_move","rule","pass_if","fail_if","chance_pass"}   chance_pass = 0-100

## Setup test (Dec 23, not scored)
Gemini 3.8 Flash (search) returned 3 valid JSON ideas. Watch for: a "new" idea close to a live rule (it proposed an NFL wind Under; a wind rule is already live), high chance_pass
numbers (59 to 71%) that history does not support, and home pages given as the data source. Hold Claude's entries to the same standard.
