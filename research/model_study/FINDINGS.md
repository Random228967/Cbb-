# Model study, Dec 12 2026

Data: 26,548 historical bet candidates (SBR per-book opening lines + scores, NCAAB 2019-2026, NBA/NHL 2024-2026), every DraftKings/FanDuel/Fanatics
price at the open with a positive edge vs the other books' no-vig median. Plus our own logged picks: 372 CBB-tab picks, 64 scanner picks.
Scripts: build.py (dataset), an1.py (buckets), an2.py (models, out-of-sample on the 2025-26 and 2026-27 seasons), an3.py (calibration).

1. The other-books edge is only about half real. Outcome ~ 0.54*consensus + 0.51*book's own price: truth sits halfway.
   Share of the computed edge that showed up in results: moneylines 0.7-0.8 (well calibrated), totals ~0.45, spreads ~0.25.
2. Spreads at the same line (only the price differs) carry almost no real edge (0.16 +/- 0.65). Spreads/totals 1-2 pts off the
   other books carry most of it (0.67-0.72). >2 pts off: none (bad feed lines). -> small bets now need a 1-2 pt gap (or a moneyline).
3. Out of sample (2025-27), no model beat a simple rule by a meaningful margin: logistic, gradient boosting on wins, gradient boosting
   on CLV and blends all land within +/-2% ROI. Bigger computed edges beat the close more, but did not win more.
4. Pinnacle is the signal. Scanner picks where Pinnacle led (US books not yet moved): 41 picks, 16-10 +4.6u, beat the US closing line 80%
   (+4.5%). Consensus-only picks without Pinnacle: CLV -3.7%. Fanatics was the weakest book in every cut.
5. CBB tab: opener test 254 graded, CLV -1.3%, beat close 36% (clearly no edge). Line-shop test: line 1.3 pts better than the close on
   average, 75% of the time (promising, matches finding 2). Old model: too few picks.
6. Edges found 12-48 h before tip faded to ~1.5% by Pinnacle's close; under 12 h they held at 3-5%.
7. Bankroll: at a true 3% edge on -110, 300 bets -> 70% chance of profit, median +9u, typical worst drawdown 15u (95th pct 30u).
   It takes ~1,000 bets for results alone to prove an edge; closing-line value shows it in ~100-200.

# Part 2: Odds API history (Pinnacle + 9 books), Dec 12 2026
Data: 8,790 credits -> 208 college basketball snapshots (28 days Jan-Mar 2026 = train, 24 days Nov 18-Dec 11 2026 = holdout, 4 per day)
and 84 NBA snapshots; joined to final scores (93% of games matched). One bet per game/market/side, first time it qualifies.
Scripts: hb.py (dataset), hyp.py (8 pre-set hypotheses), grid.py (238 threshold configs on train -> holdout), best.py, robust.py.

1. AGREE rule works: price beats Pinnacle no-vig by 2%+ AND the other US books' median by 1%+. 424 bets in 52 days:
   train +15.1% ROI (286), holdout +22.7% (138); day-clustered 90% CI +7.9% to +26.5%. Spreads/totals 58.3% win (228 bets).
   ROI rises smoothly with both thresholds (heatmap) - a real signal, not one lucky cell. All top-25 train configs were positive on holdout.
2. Pinnacle-led (Pinnacle 5%+, other US books disagree): -5% on 182 train bets; switched off as bets.
3. Most of these prices are at books you don't have: 3.1/day at DraftKings/FanDuel/Fanatics vs 8.2/day at all 7 (BetRivers, Caesars,
   ESPN Bet, BetMGM). More accounts = more bets.
4. NBA: almost no qualifying prices at 2 snapshots/day - the NBA market is too efficient for this.
5. Expect live results below these numbers (winner's curse, lines pulled, limits): plan on roughly half the backtest ROI.

## Dec 13, 2026: Do FantasyPros' most accurate NFL analysts beat the consensus? (free data, no credits)
Script: auto/study_nfl_analysts.mjs. Top-10 analysts chosen by 2025 weekly accuracy (no look-ahead), tested on 2026 weeks 1-13,
QB/RB/WR/TE starters (1,637 player-weeks), PPR fantasy points.
- Overall: no better than the full consensus (average rank miss 8.95 vs 8.95; correlation with actual 0.530 vs 0.528).
- When they disagree with the consensus, the player's actual finish lands on their side 53.6% of the time (444-385, z ~2).
- Disagreements of 3+ spots and 15%+ (the live NFL test's trigger): 30-16 = 65% (n=46, z ~2; small).
- Read: a weak directional signal on fantasy finish, nothing on overall accuracy. It says nothing yet about beating yardage
  prop lines (books know more than the consensus; a yardage prop needs 52.4%+ at -110). Keep the live NFL test logging; don't bet it.

## Dec 13, 2026: 25 strategy tests from the "Alternative winning strategies" doc (free data)
Data: ESPN open/close + scores (odds-data branch research/espn2: NBA 2021-26, NFL 2018-26 minus 2019, CFB 2018-25, NHL 2022-26,
NCAAB broadcasts 2023-26), Open-Meteo kickoff weather, espn_open_close.csv.gz, hist_cands.pkl, live ledgers. Scripts: research/strategy_tests/.
~30 tests -> expect 1-2 false passes at z~2.
PASS / PROMISING
- NFL wind >=10 mph unders 58.8% (n=422, z=3.6, +12% ROI at close); 2018-22 59.8%, 2023-26 57.4%. Totals cut ~1 pt, scoring falls ~3.7. Gusts 25+: 61.1% (n=208). Caveat: actual wind, not forecast.
- NHL backup goalie (<35% of team starts): bet opponent ML +8.6% ROI (n=1,297; excl. pulled-goalie games), +9.9% incl. Caveat: ESPN close may predate goalie news; starter inferred post-game.
- CLV: live bets +5.7% vs Pinnacle close (n=6, 83% positive); pin-led logged +5.7% (n=47, 85% positive!) vs history -5% ROI -> watch; pass ledger -0.35%.
- Sizing: quarter-Kelly cuts median drawdown 23% -> 10% vs flat (sim, half edge).
- Timing: AGREE picks found 9-12 ET +33.5% (n=193), 12-16 +8.6% (189), 16+ -15.2% (42); CLV positive at all times.
- College ML longshots: +400..+1000 -22%, +1000+ -57% at close; AGREE never past +300 -> formal cap.
- NBA Cup group games unders 54.6% (n=240) vs 48.6% control; final group night favs 5+ 15/21.
- NBA altitude overs 54.8% (n=429, z=2.0); Utah 56.5% (borderline).
- NFL primetime unders 55.4% (n=433), both halves ~55% (known).
FAIL: college early-season totals (closing line unbiased; openers move more early), totals-shaded-up blind unders, college WDNC hedge (-1.4%),
West Coast NFL night (50%, n=56), NBA rest/travel (47.2% home B2B, weak), refs (-1.9%), high NBA totals, dynasty playoff dogs (-12.7%),
NBA tanking (46.9%), popular NFL fades (48.5%), CFB favorites/home/national-TV overs/bowls, untelevised college games (no softer; AGREE worst there +4.4%),
NBA early-season totals (direction flips by season), Kalshi (tracks Pinnacle; MD enforcement allowed by 4th Cir. Nov 17 2026).

## Dec 13, 2026 (evening): Master Compendium of Advantage Sports Betting, methods tested (scripts research/strategy_tests/t_c*.py)
- NFL wind update with 2019 included: wind >=10 mph unders 60.2% (n=483, z=4.5); 2018-22 61.9%, 2023-26 57.4%. Primetime unders 57.3% (n=484).
- Line shopping: best of DK/FD/Fanatics = +1.48 pts edge vs DK alone (20,286 exact-line prices); +Caesars/BetRivers: +2% prices 7.6% vs 6.1% of the time.
- Devig: Shin/additive better calibrated than proportional on 36k closing MLs (NCAAB favs >80%: prop 88.9% vs won 91.4%), but Shin on AGREE MLs drops 74 picks that returned +12% -> keep proportional.
- Measured slopes: NCAAB spread 0.0377/pt, NBA 0.0368 (scanner 0.033/0.030); totals 0.0259/0.0251 (match). New slopes added 26 backtest picks at -20% -> no change; recheck later.
- Benter blend (Pinnacle + consensus logits): holdout LL 0.6838 vs 0.6845; blend bets +11% vs AGREE +26.7% -> no change. Elo+market blend: Elo weight ~0 (NBA/NHL/NCAAB); NHL blend bets -20.7%.
- Calibration: AGREE realized ROI by est. edge 2-4% +14.5%, 4-6% +20.3%, 6-10% +32.7%; CLV/edge 0.73.
- Kelly: backtest daily exposure median 2.8u, max 14.3u (quarter-Kelly, halved edges). Built: ½u rounding, 10u/day cap.
- Wong teasers: NFL dog legs +1.5/+2.5 -> +7.5/+8.5 won 77.8% (n=510; 73-84% every season 2018-26); 2-team dog teasers +11% at -120, +7% at -130. Fav legs 78% -> 63% (2018-22 vs 2023-26). Live test nfl_teaser added.
- Half points: fav wins by exactly 3 in 9.1% (lines 2.5-3.5), 7 in 6.9% (6.5-7.5); buying on/off 3 or 7 worth it up to ~-128.
- Steam fade (bridge too far): NCAAB 3+ pt moves 52.0% (n=2,065, -0.8%); others lose -> fail.
- Not testable with stored data: halves pricing (live halves test logged 1 pick since Dec 12 at ~130 credits/day -> review its credit use), live overreaction, derivative lag, SGP correlation, Asian books. Not used on principle: beards/proxy accounts, decoy line moves, parlays to dodge limits, poison pills.

## Dec 14, 2026: first exploration run (details: EXPLORATION_LOG.md; scripts research/strategy_tests/t_epl*.py, t_layoff.py, t_nhl_pl.py, t_wind_fc.py)
Credits: this run spent 31 (30 research: EPL historical snapshots; 1 soccer paper-test check scan). Yesterday (Dec 13 ET) the account used ~573 credits (11,193 -> 10,620), ~541 of them
paper tests before their caps were lowered (FP 328, halves 133, props 80); with today's caps expect ~200-250/day. Quota check (free endpoint): plan 20,000, used 9,411 this cycle
(~8,800 went to the Dec 12-13 history pull right after the reset), 10,589 left -> with the 3,000 floor the real budget to ~Jan 13 is ~260/day, not 330.
- NFL wind rule re-tested on archived FORECASTS (what the live rule uses), 2022-26: forecast >= 10 mph or gusts >= 25 -> unders 63.0% (n=216)
  vs actual wind 61.8% (n=251). Day-ahead forecast (24 h) as good as same-day. But 2024-26 only ~54-55% (2024: 45%) -> near break-even at
  -125 (55.6%). Watch live CLV; consider asking for -115 or better (user's call).
- NFL wind teaser legs (Under +6): 76-79% per leg, no win-rate gain over the straight under. Parked.
- EPL soccer: FanDuel/Fanatics opening prices that beat other books' opens by 3%+ beat the later market by +6..+11% in SBR data, but SBR
  openers aren't simultaneous (AI critique). Kill-check with 3 same-moment Odds API snapshots (30 credits): 0 of 450 DK/FD/Fanatics prices
  beat Pinnacle by 2%+ (means -5.5..-6.5%). Same idea at the close lost -46% (n=77). -> FAILED; the soccer paper test stays only as a
  2-credit/day tripwire until Dec 28.
- Ruled out: NBA altitude overs (season-to-season noise; closed), EPL draws, EPL price buckets, NCAAB long-layoff unders, NHL puck line vs ML,
  NFL cold/wet calm-wind unders, AGREE split by Pinnacle's last move.
- Caesars vs BetRivers: BetRivers better in backtest (+13.9% n=110 vs +4.6% n=101) and live test (5-3 vs 2-5); not significant. Lean BetRivers.
- Win-more-often check: dropping AGREE moneylines +150..+300 would lift win rate 50% -> 67% but those MLs carry the BEST CLV (+4.1%, 80%
  positive, n=121) -> rejected; it would throw away real edge.
- Wind timing: totals fall 1.65 pts open->close in wind games (0.76 otherwise); unders at the open 63% (n=160). Earlier alerts look better on
  paper but 2024-26 is near break-even; parked until live wind bets show CLV.
- More ruled out (Gemini Pro brainstorm, pre-registered): NFL heat unders, CFB static-line home dogs, NHL split-opening-total unders, AGREE by slate size.
- nhl_goalie paper test now also uses DailyFaceoff confirmed starters (ESPN confirmed both starters too rarely to log anything).
- Pin-led ledger: CLV +5% vs both Pinnacle and US closes (n=51) looked like the strongest group, but of the pin-led picks the scanner live-
  checked only 2 were really at the book (10 'does not offer'): mostly phantom feed prices. Not a bet candidate (Gemini flagged it).
- Tooling: auto/ai_models.mjs now times out a hung free model after 150 s (one hung model used the whole 15-min job today).

## Dec 14, 2026 (second run, 10:50 ET-12:20 ET): latency, persistence, Pinnacle outage
Credits: 0 this run (Pinnacle check, collector and AI calls are free). Today's research total stays 30 of 40.
- PROTECT: Pinnacle's public guest API has answered 503 "maintenance" since ~12:10 UTC (7:10 AM ET); our Pinnacle archive has no update after
  12:08 UTC. While it is down the AGREE rule cannot fire (it needs Pinnacle), and every game looks "not posted by Pinnacle", so the ½u
  "small" consensus-only rule (DK/FD, moneyline or 1-2 pt line gap) is the only bet type that can alert. No alert has gone out since Dec 13.
  Fixed a status bug: the scanner reported the Pinnacle feed as "ok" with 0 games when the league list failed; it now reports FAILED
  (status only; bet logic unchanged; takes effect at the next scanner window). Proposal for the user: suppress "small" alerts while the
  Pinnacle feed is failing (their backtest assumed Pinnacle simply hadn't posted the game, not an outage).
- Y1 edge persistence by book (Odds API snapshots, ~3 h apart): share of +2%-over-Pinnacle prices still there 3 h later: FanDuel 46%/32%
  (train/holdout, mostly moneylines), BetRivers 17%/39%, Caesars 30%/9%, DraftKings 12%/14%, Fanatics 10%/0%, BetMGM 5%. Hypothesis
  (Caesars/BetRivers slowest) FAILED; book order is unstable between seasons. Both AI critics: persistence on a 3-h grid partly measures
  feed caching / ghost prices, not book speed; treat as descriptive.
- Y2 "stale book after a Pinnacle move" vs static disagreement: CLV identical (+0.2/+0.1% train, +2.9/+2.8% holdout) -> FAILED.
- Y3 pin-led CLV by Pinnacle limit: NCAAB >= $1,500 +6.4% (n=25) vs below +5.3% (21); NBA >= $5,000 +8.8% (8) vs -4.8% (4). Direction as
  expected, n too small; re-read on the ev ledger's new pin_limit field (AGREE picks) at ~50.
- Y4 AGREE prices are short-lived: only 22-28% are still AGREE 3 h later (DK/Fanatics 0 of 6). Gone vs lasting CLV: train +3.7% vs +3.0%,
  holdout +2.6% vs +3.3% -> no difference (part b FAILED). Practical: an AGREE alert is worth acting on within minutes, not hours.
- NEW proprietary dataset: test-only tick collector (auto/tick_collect.mjs, .github/workflows/tick-collect.yml) records every price change
  of 8 US books (SBR board) + Pinnacle (lines + max stake) every 3 min, 9 AM-11:45 PM ET, NCAAB/NBA/NHL/NFL -> odds-data ticks/. Test run:
  ~650 ticks per keyframe, ~25-55 changes per 5 min, 20 s per pass, 0 credits. research/model_study/latency_map.py turns it into the
  latency map (definitions fixed before data; sustained-move and half-follow variants added from the AI critiques). First read after ~7 days.
- AI panel (Gemini pro-latest, Muse Ember; Gemma rate-limited, Flint timed out): both said Y1/Y2 can't separate book speed from feed
  staleness on a 3-h grid and n is too small; both named live fill rate as the most useful next measurement (the scanner's availability
  sample, approved today, starts at its next window; note it checks via the Odds API, so the user's own bet slips remain the ground truth).
  Gemini: edge is likelier in derivatives/props where US books originate lines (our halves/props paper tests cover this).
- Execution reality check (AGREE, current stakes): ~2 alerts/day x 1u ($10) x ~+4% (CLV-based) ~= $5-6/week expected. Edge is real but
  volume/stake is the bottleneck; account limits are unlikely to bite at $10 units.

## Dec 14, 2026 (third session, user-requested free exploration): our own lines + how Pinnacle makes its lines
Prompt saved at research/model_study/EXPLORE_PROMPT.md. Credits: 10 (alt-line kill-check); today's research total 40 of 40.
Everything else free (ESPN, SBR, Pinnacle archive, Odds API history already on disk). Details: EXPLORATION_LOG.md; sources: LINEMAKING.md.
- HOW PINNACLE MAKES LINES (public sources + our data): models first, sharp bettors as paid "consultants", limits that rise toward the
  start. Our archive: NCAAB opens at a $500 max stake and closes ~$3,000 (NBA $3k -> $20k, NFL $20k -> $100k). In college basketball
  Pinnacle's 10 AM line is NOT the lone leader: it later closes ~50-56% of any gap with the US-book median, and when it moves it moves
  toward the US books 68-74% of the time; a score model adds ~0. This is the mechanism behind AGREE (both anchors agree -> price is
  really off) and behind the failure of Pinnacle-only edges (Pinnacle moves to the US books).
- OUR OWN LINES (walk-forward score-only NCAAB ratings, research/ownline/ratings.py): accuracy close to the market by Feb-Mar (MAE 8.84-
  8.93 vs close 8.69-8.77), poor in Nov-Dec. Tests: Pinnacle does not move toward it (FAIL); DK openers do (61-64%, +1.1 pts) but betting
  them hit only 51-52% (FAIL); as a filter on AGREE bets it flips between seasons (FAIL); "US outlier opener + model" hit 57% ATS +7% in
  all three seasons on SBR openers but FAILED the same-moment kill-check (50.3% / 55.4%) -> timing artifact. A score model adds nothing on
  top of Pinnacle + the US consensus. (AI red team agreed: "kill it".)
- DERIVED MARKETS (new free dataset: 1H lines from SBR + 1H scores from ESPN, 2023-27, odds-data research/h1/): books already price 1H
  spreads/totals consistently with the full-game line, including the |spread| effect; our derived lines found nothing (D1-D4 FAIL;
  an NBA 2026-27 "pass" was just early-season 1H unders hitting 54%). Data trap logged: SBR's historical 1H "current" lines are in-game.
- ALT LINES (kill-check, 10 credits, 5 games): bought points at DK/FD cost about the same hold as the main line (NBA a bit less;
  NCAAB maybe ~1.5% more, tiny n); selling points is far worse. -> NEW PAPER TEST "alt carry-over" (alt_ledger.json, <= 6 credits/day,
  never alerts): on each AGREE spread/total pick, log the book's bought alt ladder + Pinnacle's own ladder; pre-registered kill rule
  (Muse): after 20 picks, if the median +1.5..+4.5 rung edge < 1% while the main edge >= 2%, it's dead. If it survives, it is the user's
  "win more often" lever: same bet, bought points, win rate ~60% -> ~70-80%, at a measured EV cost.
- NEW DATA: tick collector now also records pregame 1H lines (NCAAB/NBA); h1-history collector built (manual).
- OTHER AIs (free rein): Gemini Pro + Flash (with web search), Nemotron Ultra, Muse Ember. All four independently said: don't out-model
  Pinnacle's main line; go to derived markets and book lag; log real fills. Gemini Flash's "biggest mistake: treating Pinnacle's line as a
  math problem you can duplicate" matched our data. Red team caught: first snapshot != true open, possible third-market leader, alt test
  sample too small (-> Pinnacle-own-ladder check + price-based kill rule adopted). Gemma rate-limited; Flint timed out (both again).
- META (scoreboard of idea kinds): situational angles ~0/50; own score model 0/5; derived-market pricing 0/4; structural "two anchors
  agree" (AGREE) 1/1 and still the only live winner; timing/latency real but mostly already inside AGREE. Shift effort to execution
  (fills, speed, alt legs) and the minute-level timeline, not more models of the main line.

## Dec 15, 2026 (daily run, 04:55-06:15 ET): a line-translation bug, alt test repaired, injury timeline started
Credits: research 5 (alt-market kill-check). Dec 14 total (04:35Z -> Dec 15 04:24Z): 180 (10,620 -> 10,440), under the 260/day target.
- PROTECT: scanner, live tests, collector all ran; no stuck picks; heartbeat fresh; Pinnacle feed back to normal. Real bets 4-3 +1.06u,
  CLV +3.2% (n=7). "Cancelled" scanner runs are queued duplicates replaced by newer ones (by design), not failures.
- BUG FOUND (needs the user's yes to fix, live bet logic): our spread translation between different lines uses a constant slope
  (3.3%/pt NCAAB, 3.0% NBA). Basketball has no ties, so across zero that is wrong: Pinnacle -1.5 vs a book's +0.5 on the same team is
  worth ~2.6% cover probability, not 6.6%; -0.5 vs +0.5 is worth 0%, not 3.3%. Out of sample (2024-27) the error falls from 3.3 to 1.1
  probability points with a one-line "trim" (no credit inside -0.5..+0.5). 64% of backtest AGREE spreads were such zero-crossing
  translations; corrected, 66 of 68 lose their edge (realized 37-29, +6.8% ROI, SE 12% = noise around ~0). Two live AGREE alerts of
  this kind (Charleston +1, NC State +1 at Fanatics) were blocked by other checks, so no money lost. CLV on such picks is inflated too.
  PROPOSAL: apply the trim in the scanner (NCAAB/NBA spreads). Effect: ~16% fewer AGREE bets, the ones with no real edge.
- ALT-LINE PAPER TEST REPAIRED: the Odds API has no alternate lines for FanDuel/Fanatics NCAAB (only DraftKings) -> those picks are
  skipped (saves credits); GitHub ran the 30-min job only every 1.5-2 h, so ladders were fetched 45-80 min after the alert -> now polls
  every 3 min in long windows; each row records lag_min. First 3 rows are not usable for the kill rule (edge already gone).
- NEW PROPRIETARY DATA: the tick collector now logs ESPN injury-report changes (NBA 94, NHL 91, NFL 800 players listed) with our own
  timestamps, for the news -> line-move timing study, and records tomorrow's odds board after 5 PM ET (evening alerts are often for
  next-day games). gap_life.py measures how long AGREE-size gaps stay open: first 1.5 days, 5 gaps, median 3 min (n too small).
- Real-bet placement delays: median ~14 min after the alert (0.4 to 72 min). The 72-min one (Charleston/Belmont over) was placed after
  Pinnacle had moved against it; it still closed +EV. Executed-price CLV is the right judge (Gemini and Muse both asked for it).
- Ruled out / untestable: multi-book AGREE (too rare: 4% of bets), favorite spread -> moneyline carry-over (too few favorite AGREE spreads).
- Dec 15 ~7 AM ET: the user approved the zero-band fix; live in auto/ev_scan.mjs (effD in pinFair and the consensus fairA). A scan-now
  pass on the new code ran cleanly. Scheduled windows from 6:58 AM ET onward use it.

## Dec 18, 2026 (deep session after the Dec 16-18 pause): the live AGREE edge is mostly on prices you can't get
Credits: research 0 (all free data). Odds API: 10,435 (Dec 15 10Z) -> 9,649 (Dec 18 12Z) = ~262/day, on budget.
- PROTECT: SportsbookReview's basketball/hockey boards went empty Dec 16; the scanner had moved to Action Network, but our tick collector
  had not -> fixed (records Action Network every pass, from 6:45 AM ET). Stale "closes" on ~36 picks around the switch -> new
  clv_recheck.py recomputes CLV from our Pinnacle archive's true close. No stuck picks; all jobs ran; FP prop bet-slip links work (57/60).
- MAIN: of 45 AGREE-tagged picks since Dec 11, 34 were not really offered (31 Fanatics feed prices) and those carry the good-looking
  CLV (+3.9%). The 7 real, alerted prices: CLV -5.0% vs Pinnacle's true close (2 of 7 beat it). In 3 of 5 DK/FD alerts, the US book had
  moved first and Pinnacle followed within minutes. Likely adverse selection: the gaps you can actually bet are often informed US-book
  moves, and the stale gaps are the ones you can't get. The backtest's CLV used a snapshot hours before tip, so it couldn't see this;
  its outcome ROI is still positive. n=7 is small. Real-money record 7-4 (+1.88u) so far.
- DECISION RULE (proposed to the user; Gemini Pro's suggestion): after 25 verified DK/FD AGREE alerts (now 6), if their true-close CLV
  is still below 0, recommend pausing AGREE alerts. Next research: "who moved last" (US book vs Pinnacle) as an alert-time filter,
  measured on our own tick data from Dec 18 on.
- Tests: Caesars/BetRivers 18-35 (-28.5% ROI) but true-close CLV +1.5% -> mostly bad luck so far. FantasyPros big-line props 17-14
  (the early 5-0 regressed).
- AUDIT (user request, Dec 18): re-graded every graded pick in every ledger from its stored score/stat (audit_ledgers.py): no wrong
  WIN/LOSS and no wrong pnl (2 test-book rows are graded at the live-checked price by design). FantasyPros user bets 18-13 +3.41u match
  the app checkmarks (32). Found and FIXED a scanner bug: Action Network was only used when SportsbookReview was completely empty, but SBR
  returns partial boards (today 1 of 35 college games) and lists finished games for past dates -> (a) the scanner skipped most games
  today, (b) 23 picks from Action Network games (2 of them your real bets) were never graded and would have been voided after 4 days.
  Now whichever source lists more games wins and each pick is graded from its own source; a scan-now pass graded all 23 and scanned 121
  college games. The running scanner window (old code) was cancelled so the fixed one took over at once.
- clv_recheck.py now measures CLV at the price each pick is graded at (bet slip / live-checked price).
- 25-alert pause rule APPROVED; built as notify.json "agree_alerts" switch (AGREE alerts only) + a counter line in daily_status (6/25, -6.2%).

## Dec 19, 2026 (daily run): no strategy change beats the current rules; speed is where real bets are lost
Credits: research 0. Account 9,144 left (Dec 19 04Z). Use by UTC day: Dec 16 ~430, Dec 17 ~370, Dec 18 ~480 - over the ~260 target, almost
all from manual sessions (scan-now passes, probes, boost pulls). Scheduled jobs alone: scanner live checks ~60/day + paper tests ~130/day
= ~190-200/day -> ~4,100 left at the ~Jan 13 reset if no heavy sessions (floor 3,000 safe). No caps lowered. Note: the scanner's live-check
budget divides by days to MONTH END, not to the ~13th reset, so in late December it allows up to 150 checks/day; it has not bound yet.
- PROTECT: all jobs ran; no pick stuck > 2 days (late West Coast games from last night grade on the next scanner pass); audit_ledgers 0
  errors (3 test-book rows graded at the live-checked price by design). 25-alert rule 12/25, true-close CLV -1.7% (no pause yet).
  No NFL wind bets yet this weekend (scans 10:30 AM / 1:30 / 4:30 PM ET look 8 h ahead).
- RESULTS (new results_breakdown.py, step 5b): 94 executable graded picks (14 real, 80 verified offered). Real bets 8-6 +0.83u, CLV -1.5%
  (n=11). No group with n >= 30 stands out; 9 candidate filters chosen on the first 70% all failed or were too small on the last 30%.
  -> Nothing to propose. Same verdict with CLV measured against the US books' close instead of Pinnacle's.
- EXECUTION: 8 of 22 real-bet attempts found the line gone. Our ticks show FanDuel moving 8-15 min after the alert in those cases. AGREE-size
  gaps live a median 11 min (n=30): 80% still there at 3 min, 63% at 9, 43% at 15, 23% at 30. Your median time to attempt is ~16-23 min.
  Practical: bets placed within ~5 min of the alert are the ones that exist. (Caveat from all 3 AIs: the real bets' CLV is -1.5%, so
  faster betting only helps if those gaps are good ones; the 25-alert rule still decides.)
- NEW: in college basketball, when Pinnacle and the US books disagree by 2+ pts, the US median predicted results better than Pinnacle
  (holdout n=38, significant; train n=437, not). Supports keeping AGREE (needs both) and keeping Pinnacle-led off.
- RULED OUT: Pinnacle's limit as a quality signal; morning-only / ML-only / book filters on real data (too small, flipped on holdout).
- Backtest recheck: with the zero-band fix, AGREE spreads/totals at your 3 books are rare (46 bets in 52 days) - the AGREE backtest is now
  mostly moneylines (+13% ROI on 115 train bets, wide interval). The Dec 10 "1-2 pt gap" claim can't be rechecked (6-9 bets per band).
- BET SIZING (user question, Dec 19): bigger stakes on higher-edge picks are NOT worth it yet. In the backtest, higher edges beat the close
  by more (CLV 2% -> 4%), but they won less often and realized ROI didn't rise; tiered stakes added ~1-2u expected per ~200 bets for ~30%
  bigger drawdowns. On the 104 real/verified live picks, 2u on 5%+ edges would have lost ~4u more (noise) and on your 16 real bets
  expected value is ~0 under every scheme. The approved quarter-Kelly (after 300 bets) would mostly stake 1/2u at a 100u bank.
  Revisit at ~30 verified 5%+ edge bets with CLV clearly above the rest.

## Dec 20, 2026 (Sunday daily run): chasing US books after Pinnacle moves loses after the vig; Fanatics prices are mostly not real
Credits: research 0 (Sunday allowance of 150 not needed: nothing survived to a kill-check). Account 8,823 left (Dec 20 09:35Z) vs 9,144
(Dec 19 04Z) -> ~260/day, on target. No caps changed.
- PROTECT: all jobs ran; nothing stuck > 2 days. audit_ledgers: 4 test-book rows graded at the live-checked price (by design; 1 new).
  6 FP props from Dec 18 (Wiggins x3, Draymond x2, W. Carter Jr) have no box score -> they auto-VOID (or REVIEW for your placed Wiggins
  points over 6.5) after 48 h; if Wiggins sat, the book voids that bet. No NFL wind bet yet; Sunday games are scanned 10:30 AM ET on.
- RESULTS (results_breakdown.py): real bets 16-6 +9.0u (big Saturday), but true-close CLV ~0% (+1.0% n=22 by daily_status, -0.0% n=18
  executable) -> the record is ahead of the price quality. 25-ALERT RULE 16/25 at -1.3%. 162 executable graded picks; 9 train-picked filters
  re-scored on the last 30% (n=45): none beats "all" by more than noise (drop DK +1.6% vs +1.4%; MLs-only +4.0% but n=20). No proposal.
  Executable MLs CLV +2.0% (n=53) vs totals -0.3% (n=68): watch, not yet a holdout result.
- FANATICS AVAILABILITY: of 49 Fanatics shadow prices availability-checked, 1 was really on the board (DK 4/13, FD 20/35). Your real
  Fanatics alerts: 3 of 5 attempts missing. The Fanatics prices our feeds show are mostly stale. (Logged as a protect note; any change
  to which books alert is your call.)
- I1 STALE-FOLLOW FAIL (new stale_follow.py, 3-min ticks Dec 14-19): betting DK/FD when they still sit on the old line 6 min after a
  sustained Pinnacle move beats Pinnacle's close 73% of the time by +0.84 pt, but after the -110 vig EV is -1.2% (holdout -3.5%, n=152).
  With a second US book already moved: -2.2%. Slow books (Fanatics/Hard Rock, +1.5-1.8%) are the phantom-price books above.
- I3 FOLLOW-THE-LEADER FAIL: a Caesars move Pinnacle hasn't matched predicts Pinnacle's close only a bit above chance (36% vs ~29%);
  DK/FD stale bets -2.8% (n=783).
- I2 PROP CLOSES (pre-registered PASS, thin): of 30 FP props whose close differed from our price/line, 21 moved our way (70%; train 15/21,
  holdout 6/9; 'big' 9-0). Only Dec 18-19 slates -> supports continuing the props test; not a rule change.
- NEW DATA (logging only): live_tests.mjs now keeps wind_obs for EVERY checked outdoor NFL game (forecast at each scan + DK total),
  completed at grading with observed wind (Open-Meteo past hours), final total and DK close -> forecast-vs-actual + total-move archive.
- Latency map refresh (Dec 14-19): after a Pinnacle move, US books follow within 5 min 6-20% of the time; 43-86% never before tip
  (NCAAB); Caesars follows fastest (median 15 min). The money question (does that lag pay?) is I1: no, not after the vig.

## Dec 20, 2026 — reconciliation of my real bets (I logged this; written in first person from here on)
- I logged all 36 settled Dec 20 bets (19 won, 11 lost, 2 void, 4 parlays lost) and the 3 open FanDuel Monday bets to real_bets.json.
  Net +$69.30: game bets 9-3 +$104.60; single props 10-8 with 2 voids +$16.70; parlays 0-4 -$52.00. Total staked $871.
- I corrected my own earlier statements: (1) Delaware was a DraftKings moneyline +154 for $25 (lost), not the FanDuel -142 in the scanner
  ledger, which you did not place; (2) Saint Louis was -30.5, not -29.5; (3) Duren was 7+ rebounds at DraftKings +116 (voided), not 6.5;
  (4) Wiggins points was Fanatics -120, not -115; (5) Flemings was FanDuel -136. (6) My "1-1" game-bet count was wrong: it is 9-3.
- I found the scanner missed several real bets: Virginia +3.5 ($45, won) and Virginia ML ($10 boosted, won) at Fanatics, and props on
  Murphy, Vassell, Castle, Champagnie, Walsh, Burries, Ware and Dort. So the scanner's real-bet record covers only part of your betting.
  The Dec 20 scanner tally (1-1 game bets) therefore understates your results. I am not changing the live scanner for this.
- Parlays: 4 of 4 lost (-$52). The scanner does not track parlays; I am not recommending them either way.
- Unit mismatch: the standing unit in our records is $20 (user, Dec 16); your export uses $25 per unit. I kept dollars in real_bets.json.
- Duplicate: Utah Tech Over 166.5 was placed twice at FanDuel ($15 each); both won. Our ledger had both rows, which matches your bets.
- Open for Monday (FanDuel): Lindenwood @ Kansas State Over 151.5 ($33), West Virginia -34.5 ($25), SE Louisiana @ NW State Under 135.5 ($25).
  The scanner's Monday scans will not know about these; I will treat them as unreviewed until the next scan.

## Dec 21, 2026 (daily run): NBA props show no edge; Pinnacle's own props now recorded
Credits: research 10 (7 + 3 same-moment prop pulls). Account 8,515 left. Dec 20 used ~303: jobs ~190 (scanner 50, FP props 100, halves 36, other 4),
manual sessions ~113. To keep 3,000 at the ~Jan 13 reset we can spend ~250/day -> paper caps cut: halves/team totals 40 -> 16, NFL props 15 -> 6.
- PROPS (most important): the 108 graded FantasyPros picks won 50.9% vs 51.5% implied by the market and 73.5% claimed by the model; best weight on
  the projections ~0. Price paid vs the no-vig close: -3.7% ±1.4 on placed props (n=36). Proposal P3 in RESEARCH_STATE.md. Wider set (J8, 675 props incl. ones never picked): also fails its holdout, but the
  projections' side won 3.6 pts more than the market implied, all of it at MODERATE gaps (10-35%), none at the 35%+ gaps -> re-test on fresh days.
  Correction: Dec 20's
  "21 of 30 closes moved our way" ignored the vig and overstated the case for props.
- REAL PROP RECORD: exported history says 43-22, but 31 props ticked as placed in the app are not in the export (12-19). Together 55-41. The Dec 19
  export has 4 bets while the app has 15 ticks that day -> export looks incomplete (some ticks may never have been placed).
- FIXED: (1) halves/team totals grader missed games that ESPN lists home/away swapped (Syracuse) or as 'University' vs 'Univ.' (UMass Lowell/BU);
  both were heading for a wrong VOID; now graded LOSS / WIN. (2) daily_status counted Delaware ML as a real pre-game loss; it was ticked 11 min
  after tip at a different price/book -> bets ticked after tip-off are excluded (real 20-8, +8.8u). (3) 'Pinnacle has no NBA props' was wrong.
- NEW DATA (free, 0 extra calls): tick_collect.mjs records Pinnacle player props every ~3 min (s='pinp', g=main matchup id, b=player, k=units,
  v=[line,over,under]); verified live (38 players in the first pass). daily_status prints PROP PRICE vs both closes.
- RULED OUT: DK/FD middles in NCAAB; US props vs Pinnacle's price as a broad edge; FP weight on big-gap picks.
- GAME BETS: no filter beats the current rule. 25-ALERT RULE 21/25 at -1.6% -> can trigger within a day or two.
- WIND: first 8 games of forecast-vs-observed (forecast 2-3 h before kickoff): see wind_obs; mean error under 2 mph, no game reached the wind rule.
- Settings changed Dec 20 in a live session, now recorded in RESEARCH_STATE: college spreads paper-only, AGREE Pinnacle minimum 2.5%.

- Dec 21 (later, user request): NBA props stay live as they are; every prop is now checked against Pinnacle (auto/pin_props.mjs, app v10.17.5, information
  only). First live scan: 20 of 224 rows matched; Pinnacle had 23 props, points only, so just 1 of 10 bet/wait props had a line. ~12 credits.
  Bug fixed: NFL prop rows went blank when a scan did not re-fetch the game.

## Dec 21, 2026 — app bug audit (v10.17.6): I fixed 22 defects
I audited index.html as a commercial app: 3 independent code reviews (one per third of the file) plus a headless-Chrome run at
390 px with the real ledgers, a GitHub-rate-limit run, and before/after comparisons. Fixed (verified on screen):
- FantasyPros "Your bets" counted a paper row at another line as your bet (Kevin Porter Jr. 2.5 vs your 3.5): 43-39 -> 43-38, +1.55u -> +2.55u.
- A prop the book VOIDed came back as OPEN forever (Dylan Harper): 9 open -> 8. Header also printed units twice.
- Real-money record counted open bets as staked and as voids: ROI +21% -> +23% ($4,241 -> $3,951 settled stakes); pending bets now
  listed separately. My Dec 20 log used new type labels ("Props - Points") that split the by-type table; I normalised them.
- If GitHub can't be reached and the phone has no saved copy, the app showed "0-0, no bets today" with no warning. It now shows a red
  banner saying picks are NOT loaded.
- Deep links (#nupick) could put any URL behind the "Make bet" button; links are now limited to sportsbook https hosts, and every
  href in the app goes through an https check (blocks javascript: links).
- iPhone zoom on the unit-size box + unbold buttons (invalid CSS font shorthand on 7 rules); bottom bar had 6 columns for 5 tabs.
- "Scan now" said "Scan finished" on a failed or timed-out GitHub run, and matched runs by the phone clock; now checks the run's result.
- Checkmark data (~100 KB) was re-parsed hundreds of times per render; now cached (cleared on every save).
- "Copied" shown even when the copy failed; REVIEW props showed as "IN PLAY / PENDING"; small negatives showed as red "-0.0".
- Classic app: phone-fallback scan lost its Stop button/timer; a re-logged deleted bet could vanish on reload; sync could overwrite a
  GitHub Action's commit (now checks the file's hash before writing); storage pruning deleted old history from GitHub (now phone-only);
  two Settings dropdowns didn't save; "Prob NaN%" on 346 rows; blank stake set $0; startup crash if storage is blocked; "Re-publish"
  and "Copy app source" would ship a truncated app without push alerts (now refused).
Not changed (flagged): the classic seed row "Villanova +10.5 LOSS" with note "58-65" conflicts with the score, but your sportsbook
history also says Lost, so I left it; read-only mode (no token) can hit GitHub's 60/hour limit; a missing price defaults to -110 in
the classic ledger math; manually-correcting an auto-grade can be undone by the next sync (classic only).

## Dec 21, 2026 — commercial-grade review (app v10.18.0 + scanner/prop jobs)
Built on the other session's v10.17.6 audit. Independent reviewer + offline reproduction of the scanner; app driven at 390 px (43 checks, tests/app_test.py).
Scanner / jobs (deployed 8:22 AM ET, window restarted):
- Undelivered alerts were logged as sent and never retried (ntfy off, web push only). Now retried while the edge lasts; app shows a banner. Wind/goalie
  alerts still went to ntfy only -> app push. A re-subscribed phone works at once (was up to 5.5 h).
- Bets could alert on an old Pinnacle price after a > 3 pt move or a pulled market; 'Skip it' was never sent for > 3 pt moves. Both fixed.
- A feed switch could alert both sides of a game or the same bet twice; and could drop late games (Dec 18 from 9:40 PM, Dec 20 from 9:30 PM ET).
- One bad Odds API reply (or the monthly reset) could lock out all live checks for good. The daily live-check cap never bound.
- Props: BET NOW alerts went out on 3.5-hour-old prices (Dec 20: Wiggins, Sabonis, Graves) -> price must be < 60 min old; a prop the books pulled
  stayed BET NOW; one network error skipped the rest of the slate; bet rows beyond the top 60 could vanish.
- Real bets are never auto-voided; stuck games are graded from the other feed; an empty GitHub reply can't be saved as an empty ledger.
App v10.18.0: bets first, records underneath; break-even price and signal age on every bet; 'moved' used 3% though college alerts start at 2.5%;
the bet sheet shows skip warnings and updates itself; started props are removed; prop price age; 'I made this bet' saves the book you tapped;
placed/not-there exclusive; un-tick works at once; expired token or rate limit falls back to the public copy with a notice; notices for undelivered
alerts, alerts off, stale prices, stopped scanner; opens offline; checkmark file can't be overwritten from an unreadable copy; +EV off no longer blanks
props; update check asks the live site; problem report in Settings; redraws only on change (open sections stay open).
CLV records before Dec 21 for late West Coast games and feed-switch picks (e.g. Campbell +34.5, Pacific U136.5) used frozen Pinnacle closes; use
clv_recheck.py numbers, not pin_clv_ev, for those.

## Dec 21, 2026 (night): full review (two independent code reviews) + settings change
- 25-ALERT RULE TRIGGERED: 25/25 verified DK/FD AGREE alerts, true-close CLV -0.8% -> agree_alerts paused (approved Dec 18). Offered prices are the
  problem: AGREE picks NOT offered at the book show +2.4% CLV (n=42), the ones really offered -0.6% (n=27).
- Fixed (all proven first): scan windows ran old code up to 5.5 h (Dec 20: West Virginia -34.5 alerted 2 h after spreads went paper-only; user bet it);
  goalie test could label another book's price DraftKings; delayed goalie alerts used the old price and skipped the -2% Pinnacle guard; props already
  BET NOW skipped the 60-minute price rule; repeat alerts for a prop already bet when only the line moved; Pinnacle archive lost 59 of 1,966 closes when a
  market was suspended; pin_posted missing on pass/test-book picks; UMBC alias; queued workflows started on old commits.
- App v10.19.0: open sheet follows the edge, tapped book survives a reload and is saved for game bets too, other-book prices shown (same line only),
  voided bets not offered, wind/goalie bets roll off and count in the record, stale-props warning, one less 1.3 MB download per open, data-file text can't run as code. 49 tests.
- Props, bigger sample: placed price vs US no-vig close -4.1% +-1.5 (n=46); vs Pinnacle close -5.7% +-5.4 (n=9). At logging the average pick pays 5.2% over the
  no-vig market; 0 of 108 were priced better than market. Model claimed 73.5%, market 51.5%, actual 50.9%.
- ERRORS CORRECTED: watch-ledger first read (see RESEARCH_STATE); Pinnacle archive arrays are [home, away] (Duke/Texas Tech boost advice had the sides swapped).
- Free sources vetted (pages read, NOT yet tested with a key): OddsPapi (250 req/mo, history not counted), PropLine (1,000 req/day, closing lines paid),
  TheRundown (DK/FD/MGM main lines, 5 min delayed, no props), ParlayAPI (1,000 credits/mo, props 3 credits), NBA official injury reports (15-min PDFs,
  history from 2021-22 through the MIT-licensed nbainjuries package).

## Dec 21, 2026 (late): BET NOW rule replayed on all 95 saved prop scans (fp_replay.py, user's idea)
- 155 graded props (first qualifying look, 49 games, Dec 13-20): 84-71 vs 76.9 expected by the market, ROI +4.4%, by-game 90% [-8,+17]. The 25-12 ledger group is mostly
  a lucky subset: the 117 qualifying props that were NEVER logged went 60-57 vs 57.6 expected (+0.5% ROI). Scans after the rule was set (Dec 18+): 40-43, -5.8%.
- Edge buckets show no clear trend (10-20% +3.5%, 20-35% +4.7%, 35%+ +7.8%, all intervals include 0). Overs -0.5%, Unders +10.7% [-5,+30] (seen after the fact; not a rule).
- Break-even needs ~4.5% over the market at these prices. N5 (loosen the gate to -7%) is WITHDRAWN as a money-maker. Counts as 1 study, ~10 cuts looked at.

## Dec 21, 2026 (11 PM): S1 season backtest result (363 games Oct 20 - Dec 12, OddsPapi history)
- S1a PRIMARY, live BET NOW rule: 544-495 (52.4%), +12.1u on 1,039 bets, ROI +1.2%, by-game 90% [-3.7,+6.2] -> NOT A PASS (interval includes 0), not a clear fail either.
- Value vs the US books' no-vig price just before tip, same line (n=845): -3.2% [-3.5,-2.9]; market moved to our side only +0.34 pts vs ~4% paid. Closing prices say no edge.
- S1b: within 2% 75-69 +3.3% [-9,+16], close value -0.6% [-1.3,+0.1]; within 5% 380-325 +4.8% [-1.3,+10.7], close value -2.6%; within 7% +1.6% [-3.5,+6.6].
- S1c: blend weight on projections +0.08, log loss 0.6851 vs 0.6853 market alone (model alone 0.7122): projections add almost nothing.
- S1d price-only rule: 241-283, -0.9% [-8.7,+6.4] (n=524), Pinnacle EV claimed +4.7% -> FAIL.
- S1e: Pinnacle 0.6874 vs US median 0.6873 log loss (n=8,289), diff [-0.0005,+0.0007] -> equally sharp. Answers the pre-registered judge question.
- Hindsight risk: projections are each day's FINAL version; bets 6-10 h out +4.9%, 1-6 h out about -11%, <1 h +26.9% (n=52): no stable pattern. Post-hoc cuts, not rules.

## Dec 22, 2026 (overnight): S2, S4-S8 (props on OddsPapi history)
- S2 (Jan-Apr confirmation of BET NOW): n=56, +1.3% [-18,+21]; within 5% n=28, -0.3% -> NOT A PASS; but only DraftKings 48 / FanDuel 144 of 703 games are in the vendor's data, so it is close to no test.
  By the frozen rule the projection rule is closed as a real-money strategy (S1: n=1,039, value vs close -3.2%).
- S5 off-market price rule (5%+ vs the other books): snapshots n=968 +9.4% [+4.7,+14.1]; holdout Dec 13-20 n=153 +4.0% [-4.5,+13.8]. Jan-Apr "pass" thrown out (mislabeled FanDuel lines).
- S6 minute replay (254 games): profit sits in prices that last under a minute (+6.9%); still up after 3 min -2.0% [-5.6,+1.6] n=1,499 -> not bettable by phone alert. FAIL.
- S7 follow the stubborn book: -12.5% n=545 -> FAIL.  S4 after a teammate is ruled out: n=288, +0.6% [-7.7,+9.1] -> FAIL; half those prices were gone within a minute.
- S8 big gaps (8%+, same price up 3 min later, edge still 5%+): found n=306 +8.0%; holdout n=167 +6.9% [-5.8,+19.0] -> NOT A PASS (interval includes 0) but same direction; pooled n=473 +7.6% [+0.9,+14.0]
  (pooled includes the data it was found on). Scan every 1-120 min: +4% to +7%, all but the fastest two intervals include 0. LEAD, paper only.
- Independent price check (Odds API scans, Dec 13-20): only 9 overlaps; 4 of 4 same-line prices matched. Too few.
- Other AIs (Gemini Pro, Nemotron 3 Ultra) predicted the S6 failure (phantom/latency) before it was run. Useful red team.
- S9 two-book prop locks at DK/FD/Fanatics (424 games, 58 days): 262 first seen (31.6/week, median lock 2.0%); only 36 (4.3/week) still up at the next snapshot, median lock 1.7%, average result +2.5% of the
  total stake. Real by construction IF both prices can be bet; 3 of the top pairs involve Fanatics (live availability of its GAME lines was 1 of 49). Logged live from Dec 22 in gap_ledger.json `arbs` (paper).
  Money is small: $60 across both sides at 2.5% = $1.50 each.

## Dec 22, 2026 — daily run (4:55 AM ET)
PROTECT / FIXES
- CREDITS: 4,356 left (Dec 21 night history pull X1/X2 spent 3,990, user allowed up to 4,000). Normal use was ~178/day vs ~65/day pace to keep 3,000 to the ~Jan 13 reset.
  Paper-test caps cut (scanner untouched): halves deriv 16->0, prop timing 32->0, soccer tripwire 3->0 (retired early, 3 picks 0-3), injury-speed 18->9, alt 6->2, prop closes 16->10.
  Expected use now ~118/day (scanner ~35, live NBA props ~56, rest paper) -> floor reached ~Jan 2 unless live prop scans are cut (user's call; see RESEARCH_STATE).
- BUG FIXED: fp-tab save step died (exit 128) on every run since the gap test was added (git add of a gap_ledger.json that did not exist yet): 3 grade runs
  (06:13, 08:26, 08:54 UTC) saved nothing. Fixed + re-ran grade (saved). The morning prop scan would have failed the same way.
- BUG FIXED: NFL wind bets stored Pinnacle's fair Under chance at PINNACLE's total, and the app showed it as the fair chance of DK's line. Dec 21 KC Under 36.5 -106:
  shown +0.5% EV, really ~-3% (Pinnacle 37 -106/-106 at bet and close). Now moved to DK's line (3.5%/pt); raw value kept as pin_under_fair_at_pin_line. KC row corrected.
- NFL wind bet #1: Under 36.5 -106 DK, DK close 37.5, Pinnacle close 37, final 43 (LOSS, -0.5u). Forecast wind 13.4 mph / gusts 39, observed 15.5 / 44.7.
- fp_ledger: 5 Dec 20 props (Wiggins x3, Duren x2) have no box score -> auto-VOID at 48 h (not bets). Wiggins Dec 18 points REVIEW (your bet): check by hand.
RESULTS (step 5b): real bets 23-13 +7.6u, but true-close CLV -0.2% [-2.0,+1.5] (n=33): no measurable edge; the record is mostly variance. Holdout filters: none with n>=30 beats
  the current rule meaningfully ('no morning' +1.7% vs +0.5% on n=38 holdout, inside noise). NO PROPOSAL.
NEW (0 credits): D22a power no-vig on live ML picks: picks that fall below 2.5% under power have the same true-close CLV as those that stay (+0.6% vs +0.7%, n=40/45);
  proportional no-vig overstates underdog EV ~1.8 pts and CLV ~2 pts. D22b alert-to-tick delay: fill 12/12 within 5 min vs 25/34 later; CLV not better when fast (n<30, too few).
  D22c BetRivers: verified prices, power no-vig: train -0.9% (n=23), holdout +0.5% [-1.1,+2.0] (n=45) -> FAIL; its "+2.3%" came from proportional no-vig on dogs plus prices
  not really offered (unverified n=19 +3.8%). Caesars +0.1%. No reason to open BetRivers for edge. New tool clv_power.py (+ daily_status POWER-ML lines).
AI red team: Gemini 3.8 Flash (power is fine; n=68 underpowered, not proof of no edge; deep links + pre-funded accounts for fills) and Nemotron 3 Ultra (check full log loss / Shin,
  not one bucket; survivorship in 'verified' -> checked: unverified rows are the phantom ones; negative CLV with a winning record = red flag). Gemma 4 / Intellect 4 rate-limited.
CREDITS used Dec 21: ~178 normal + 3,990 history pull. This run: 0.

## Dec 22, 2026 (6:15 AM): S3 college AGREE replay, read once (1,459 games)
- PRIMARY totals+ML, 3 min: n=182, +3.3% vs Pinnacle's close [+2.5,+4.1], 87-93, ROI +3.1% [-10.8,+16.9] -> meets the frozen PASS line, but NOT ACCEPTED: failed a data check made after the read.
- Why: vendor prices look frozen (median "life" 347 min; ~130 of 182 unchanged to the end). Against our own ticks Dec 14-20 (looser gaps, 1.5%/0%): our book's price confirmed 3 min later 45 of 62, midway
  through its life only 26 of 62. Confirmed ones under the live rule: n=10, +1.1% [-2.6,+4.8]. Moneylines also use proportional no-vig, which flatters underdogs ~2 pts.
- Real alerts are the better evidence: 27 verified, true-close CLV -1.5%. AGREE stays paused. OddsPapi college history must not be used for price availability.
- The same frozen-price risk applies to the S8 prop lead (vendor data too): judge it only on the live gap test.
- L1 BOOK-SPEED MAP (user's pick, same day): 92 AGREE-size gaps in 8 days of our own ticks. Gaps still up 5 min after appearing (bettable by phone): n=61, CLV +0.4% [-1.0,+1.8];
  later half -0.8%. Slow books are not leaving money on the table at this size: the gaps that last are no better than the ones that vanish. Morning FanDuel gaps last longest
  (median 15 min) and did worst (-2.2%, n=21). Evening +2.4% (n=20) is a post-hoc cut -> pre-registered L1b, read at n >= 30 new episodes (~Jan 2-5).
- CREDITS SWITCHED OFF (user, Dec 22: "No more credits for now"): notify.json odds_api = "off". Tested offline with the scanner mock: on = 1 paid call, 1 bet; off = 0 paid calls, pick logged, 0 bets.

## Dec 22, 2026 (user asked: has anything been profitable?) - REAL MONEY DEEP DIVE (real_money.py, real_money_match.py, ncaaw_fav.py; 0 credits)
- Export Nov 19 - Dec 20: 115-76, +$898 on $3,951, ROI +22.7% [+8,+38]. Export is incomplete: 28 decided props ticked in the app are not in it (11-17, est -$147), 6 game bets (4-2, est +$50), and later results
  (3 open bets lost -$83; Dec 21 ticks 7-8 est -$33). Adjusted estimate ~137-106, ~+$685, ~13% ROI. Assumes $20 where no stake is known.
- NCAAW spreads (the user's OWN picks, no app input): 28-13, +$214. TRUE-CLOSE CHECK: 40 of 41 matched to ESPN closes: better number than the close 34, same 6, worse 0, avg +2.88 pts +-0.51. Losers moved his way too.
  FIRST real-money group here with clear closing-line value. Rough worth: ~3%/pt (sd 13) x 2.9 = ~+9 pts of win chance = ~+12% ROI at -110 if the close is fair.
- W1b (blind rule: every 15+ favorite at the OPEN): 317-252 55.7% [52.3,59.1] but by season 49.7 / 55.2 / 60.2 -> FAILS the pre-registered every-season bar. 30+ at the open: 50.0 / 56.6 / 69.4 (n=74/106/144).
  At the CLOSE the same teams cover 50.4% -> the value is in being EARLY. Lines exist mostly for ranked teams' games (~13%). Caveats: a few ESPN closes are in-game (40-93 pt moves); 2026-27 = DraftKings.
- NBA props: export +$286 unboosted (38-21), but with the missing ticks and Dec 21 ~54-43, est +$129; price vs close negative (-4%) -> looks like luck.
- Men's totals 19-5 all sports in the export; NCAAM 14-4: matched totals vs Pinnacle close -0.3% +-2.2 (n=9) -> too few, no price edge shown.
- Boosts: 13-14, +$190 but two SGP hits (+$141, +$105) are more than all of it.
- Correction, same day: the NCAAW picks are from a friend's own model (user). The closing-line value belongs to that model; which other bets came from it is not known yet.
- CORRECTION (Dec 22, user asked): Odds API credits reset on the 1st of the month, not ~the 13th. The credit warnings of Dec 13-22 (caps, 'floor reached ~Jan 2') were built on the wrong date.
- Bet-slip links came with the paid live check; with credits off FanDuel totals now open the game page (OddsPapi, free) and are checked against FanDuel's current line there.
- BOOST (Dec 22, user: DK 50% NBA SGP(x), 3+ legs, +100 or longer, max $50): suggested SGPx Sarr U1.5 threes -212 + TOR@WAS U238.5 -526 (same game) + DET@OKC U231.5 -346 = about +126, win 40-45%, EV +16% (proportional no-vig) to +30% (power). 21 credits. Placement and result not known yet.
- BOOST FINAL (Dec 22, 6:45 PM alert): P1 TOR-WAS U238.5 (-569) + WAS +3.5 (-144) + DET-OKC U231.5 (-422) = ~+146, ~38%, EV ~+23%. P2 TOR-WAS U236.5 (-464) + Barrett U23.5 pts (-114) + Davis O23.5 pts (-102) = ~+352, ~22% (legs treated as independent). Swaps: Thunder +2.5 fell to -4.1% vs other books; Quickley assists moved 6.5 -> 7.5 and Over is -10.7%. 15 credits.
- RESULTS (Dec 22, 10:09 PM): TOR 102 WAS 109. Boost P2 LOST (Davis 15 pts, needed 24; other two legs won). Boost P1: both TOR-WAS legs won, DET-OKC at 199 after 3 quarters vs Under 231.5 = very likely lost, not final. King of the Court pick: Flagg U8.5 assists -104 ($5); P+R+A to beat 49 (Quickley). Not known if the user placed any of them. 9 credits.

## Dec 23, 2026 — daily run (7:30 AM ET)
PROTECT: no failed workflow runs since Dec 22 9 AM UTC; scanner heartbeat fresh (12:25 UTC). No ledger stuck OPEN > 2 days. audit_ledgers: 0 grading errors
  (6 BetRivers test-book rows graded at the live-checked price, by design). fp_ledger REVIEW x2 (his bets): Wiggins O6.5 pts Dec 20 (not in the Kings-Heat box score
  per FantasyData = did not play -> should be VOID at the book) and Duren O6.5 reb Dec 20 -> check both by hand. No bugs found; no live-scanner math changes.
  NOTE: daily_status still prints '25-ALERT RULE TRIGGERED' because the rule counts all AGREE; the user re-opened college TOTALS on Dec 22 (agree_alerts="totals"). Not a bug in the bets.
CREDITS: 4,202 left (4,342 on Dec 22 = ~140 used incl. ~45 on boost checks). Pace to keep 3,000 by Jan 1: 150/day. At ~140/day the 1st arrives with ~3,080.
  Research spend this run: 0 of the 15 allowed (no kill-check needed credits; margin kept for the floor).
RESULTS (step 5b): real bets 31-16 +11.5u (n=47), true-close CLV +0.6% (proportional) / -0.5% [-2.0,+1.0] power-ML (n=41) -> still no measurable edge.
  Executable picks n=260; holdout (train to Dec 20, n=72): no filter beats 'all' (+0.7%) by more than noise (best 'drop FD' +1.1% n=48). NO PROPOSAL.
  Props: FP 'big' 32-26 +0.7u vs 'small' 33-41 -10.5u (both n >= 50 now, the pre-set read point): gap 15 pts ROI, 90% interval of the gap about +-28 -> too close to call;
  price vs close is negative for both (big -2.3% n=23). BET NOW 2-4 (n=6) / WAIT 5-4 (n=9): too few. Pinnacle prop price groups n <= 18: too few.
  NCAAW paper model 2-2 (n=4), avg move +0.25 pts; no games until after Christmas. Injury-speed test: 2 events (kill read at 20).
  who_moved: AGREE 'book moved last' 13 (CLV 0.0%) vs 'Pinnacle moved last' 25 (-0.6%) -> below 15 each, wait.
NEW (1 idea, 0 credits): D23a NEWS-LATENCY MAP. ESPN's NBA injury feed is ~1 hour behind Pinnacle: of 67 Out/Doubtful changes with a Pinnacle move, 60 came AFTER
  Pinnacle had moved (median 55 min). DK/FD are no slower on news moves (still at Pinnacle's old number 5 min later 25%, n=52) than on any other move (24%, n=581),
  and that shape already failed on price (I1, -1.2% EV). Verdict: no edge from the ESPN feed; an injury edge needs a faster source we timestamp ourselves.
SCOUTING: Talisman Red (talismanred.com) publishes free predicted margins + totals for every D1 women's game 3 days ahead, credit-only terms. Sample pulled; collector built
  (auto/ncaaw_talisman.py in ncaaw-model.yml, ~4x a day, test-only) -> research/ncaaw/talisman.json. Gives the W2 paper test an independent second rating.
AI red team: Gemini 3.8 Flash (search) on D23a (agrees: ESPN is a batched aggregator; stale DK/FD numbers partly phantom). OpenRouter free models: none answered (timeouts / 429).
  Talisman collector first fetch due 18:11 UTC Dec 23 (runs only at hours divisible by 6): next run, confirm research/ncaaw/talisman.json exists.

## Dec 24, 2026 — daily run (4:55 AM ET)
PROTECT: watchdog lists no problems; no failed jobs in the last ~600 runs ("cancelled" ones are queued copies replaced by a newer one). audit_ledgers: 0 real grading errors
  (the same 6 BetRivers test-book rows, by design). Yesterday's bets cleared from the card. Still open: tonight-graded NBA games of Dec 23 only.
  His two REVIEW props (Dec 20) are settled facts now: Andrew Wiggins was ruled out vs the Kings (back; NBC Sports) and Jalen Duren was ruled out at Boston (Roundtable; not in ESPN's box
  score). Neither played, so both should show as refunded at the book. Ledger left as REVIEW until he confirms.
FIXED (none touch the live scanner's prices): (1) halves/team-total grading did not match ESPN's "LSU New Orleans" to the Odds API's "New Orleans": Under 71.5 of Dec 21 was stuck, now WIN (62 pts).
  The live scanner matched that game correctly. (2) Talisman Red collector fired once in its first day because it needed a run in the first half of every sixth hour and GitHub starts late; now it fetches when the
  last fetch is 5.5 h old (checked: fetched 09:58 UTC). (3) Injury-report archive workflow read no switch file and fetched nothing; fixed, Dec 21-23 added, and it now runs daily (free).
  (4) daily_status no longer prints 'RULE TRIGGERED: pause' for a rule already acted on; it splits the alerts by market.
CREDITS: 3,933 left. Dec 23 used ~270; the scheduled jobs' own logs explain roughly 115-130, the rest was same-day boost and promo checks in other sessions. Limit to keep 3,000 by Jan 1: 133 a day.
  Research spend this run: 0.
RESULTS (step 5b): real scanner bets 31-16, +11.5u, true-close CLV -0.5% [-2.0,+1.0] (n=41): unchanged, no measurable edge. Live college/NBA TOTALS alerts (verified DK/FD): n=26, true-close CLV -1.3% (too few to judge at 30).
  Holdout (73 executable picks): no filter beats the current rule beyond noise with n >= 30 (best 'drop FD' +1.1% vs +0.7%, n=49). NO PROPOSAL. Morning/night totals: 0 bets so far.
  His export (all bets, incl. boosts and his friend's picks): 145-95, +$1,472 on $5,479; Dec 23 7-0, +$322, mostly boosts and underdog tokens = one day, not evidence.
  FP props: big 38-28 +3.9u, small 37-44 -10.8u (re-read at 100 each). Price vs US no-vig close -3.8% (n=100): still paying too much.
  L1 update: 129 AGREE-size gaps in 10 days of ticks, average CLV 0.0%; median life 6 min (DK 3, FD 9). Same answer with 40% more data.
  Injury-speed paper test: 4 events, 9 priced rows, all 9 negative (-3% to -10%). Too few (kill read at 20 events) but pointing to dead.
CONTEST: SKIPPED. Scheduled runs cannot attach the private repo deep-edge-research (HTTP 403 from the session's GitHub access). No idea tested, no score change. Same for the weekly GitHub sweep (next due Sunday Dec 27).

## Dec 25, 2026 — daily run (4:55 AM ET)
PROTECT: watchdog lists no problems; no failed jobs in the last 600 runs (since Dec 24 11:47 UTC). audit_ledgers: 0 real grading errors (same 6 BetRivers test-book rows, by design). Nothing stuck open.
FIXED (none touch live prices, rules or stakes): (1) his two REVIEW props of Dec 20 (Wiggins O6.5 points, Duren O6.5 rebounds) are now VOID: his own Dec 20 sportsbook export already shows both players' props as returned.
  (Duren in the export is 7+ rebounds at DraftKings; the ledger row was FanDuel O6.5. Same bet, other book.) (2) auto/research_collect.mjs did not know ESPN's new spelling 'Draft Kings' (the spelling that blocked the
  Dec 24 wind alert; live_tests was fixed that night) and would have saved another book's line. (3) daily_status credit pace rounded days down: the true limit is 120 a day, not 131.
  (4) results_breakdown counted the Delaware bet ticked after tip-off as a real bet; now left out as in daily_status (31-16, CLV -0.3% +-1.5, n=40, proportional for non-MLs).
CREDITS: 3,787 left. Dec 24 used ~146 (3,933 -> 3,787); Dec 23-24 together ~440, incl. boost and promo checks. Limit to keep 3,000 by Jan 1: 120 a day. The scheduled jobs alone run ~115-130 a day, so the floor could be reached
  around Dec 30-31, sooner with extra boost checks. The scanner stops paid checks at 3,000. Research spend this run: 0.
WIND (real half bets): 1-1. HOU-PHI Under 35.5 -104 WON (17-13). DK close 35.5; Pinnacle close 35 (-107/-105) = half a point under his number (Pinnacle was 36 at the alert). Forecast 10.3 mph, observed 9.1 (KC: 13.4 vs 15.5).
RESULTS (step 5b): real scanner bets 31-16, +11.5u; true-close CLV power-ML -0.5% [-2.0,+1.0] (n=41): no new graded bets, unchanged. Live totals alerts n=26, -1.3% (read at 30). Holdout: no filter with n >= 30 beats the current rule
  beyond noise (best 'drop FD' +1.1% vs +0.8%, n=50, inside the noise). NO PROPOSAL. Props price vs US no-vig close -3.8% +-1.2 (n=100), vs Pinnacle -4.2% +-2.2 (n=36); props he placed 50-43, +3.95u at listed prices.
  BET NOW 2-4 / WAIT 10-5: too few. Big 38-28 / small 37-44: unchanged.
  His export through Dec 24: 147-97, +$1,491 on $5,549. Without boosts 128-77, +$1,041 on $4,590. Women's spreads 33-13 (+$403), NBA props 46-25 (+$389, but the prices were ~4% worse than the close), men's totals 24-10 (+$278),
  men's spreads 15-14 (+$6). The export misses some losing props (see Dec 22), so treat its ROI as too high.
OPEN THREADS: L1b evening gaps still up at 5 min: 5 of 30. who_moved 13 vs 25, unchanged. gap_life n=131, CLV +0.1%. Early-line watcher: 139 first lines, 0 truly caught, and not a bug: there have been no college games since it started
  on Dec 23, and the Christmas NBA lines were up before its first look. Talisman collector works (6 games so far, fetched 09:48 UTC). Women's games and night-before totals restart from Dec 26 on.
CONTEST: SKIPPED (private repo not attached; second day). No idea tested, no score change.

## Dec 25, 2026 (user asked: check the women's college model's record) - github.com/inspectorgad/ncaawbb, public log on its own site, 0 credits
- 869 finished games Dec 2-23: right winner 703 (80.9%), average miss 10.98 points on the margin, 12.6 on the total. Win chances slightly too sure at the top (said 97.2%, won 94.6%, n=389).
- Against DraftKings (ESPN; 180 games with open and close): miss 10.83 vs 9.76 for the close and 10.17 for the open. Worse than the close by 1.07 +-0.65 points; winners 160 vs 159.
- 3+ points off the open: 72-53 (57.6%), line moved its way +2.47 +-0.37 (n=125). BUT 119 of the 125 were favorites, and blind favorites at the open moved +1.72 (n=180, 98-82). So most of that move is favorites drifting up, not the model.
  Predictions saved before game day only: 40-30, +1.74 (n=70), about the blind-favorite drift. Same-day ones 32-23, +3.40 (n=55), but the log has no clock time, so they may have been made after the line moved. Vs the close at 3+: 53-46.
- Verdict: honest, not sharper than the line; no evidence of its own edge. Tally +4 looks (~282).
- LESSON FOR W2: its kill rule (average move <= 0) is too easy in a season when favorites drift +1.7 from the open. At the read, compare its move with blind favorites in the same games.
- BUG FIXED (test-only): the Talisman Red collector saved predictions after games were played, when the site had already added the results (all 6 stored games). Those rows are dropped; it now saves only before 11 AM ET on game day.
  This corrects this morning's note that the collector was working.

## Dec 25, 2026 (user request) - OUR OWN T-RANK-STYLE WOMEN'S RATING (research/ncaaw/trank_style.py, trank_table.py, trank_test.py; 0 credits)
- barttorvik.com blocks bots (browser check, robots.txt), so nothing is taken from it. Rebuilt from sportsdataverse team box scores (CC-BY-4.0): opponent-adjusted offense, defense, pace; published recency rule (40 days full, -1%/day to 60% at day 80);
  prior = last season's rating at 0.8 strength, worth 4 games. Settings chosen on 2024-25 only (12 combinations; .8/4 picked from the flat bottom, 9.67 vs the 9.64 minimum). His T-Rank uses its own preseason (rosters) and a blowout rule we do not copy. Barthag exponent 11.5 is from general knowledge, not confirmed for women.
- TEST, average miss on the margin, walk-forward: 2025-26 9.78 vs W2 10.02 (diff -0.25 +-0.08, n=5,624); 2026-27 10.62 vs 11.21 (-0.59 +-0.17, n=2,216). December games against ncaawbb: 10.26 vs 11.09 (W2 10.81), n=814.
  Games with a DraftKings line (n=186): ours 9.75, W2 10.04, open 9.95, close 9.60. Differences to the lines are inside the noise. Totals: 14.25 vs 14.93 for guessing the average this season = weak.
- NOT tested yet: betting it against the opening line (needs a rule written first). Neutral sites are treated as home games in the walk-forward test (box file has no flag), but handled in the current table.
- NEXT: he pastes the real T-Rank women's table -> compare ranks, AdjOE/AdjDE, tempo, WAB with research/ncaaw/our_ratings_2026-12-23.csv; paper test only after that and his yes. Tally ~283.

## Dec 25, 2026 - OUR RATING vs THE REAL WOMEN'S T-RANK (his 8:39 AM screen recording; our table was committed before it and not changed)
- 363 of 363 teams matched. Rank agreement 0.989; offense r 0.990, defense r 0.986. Median rank gap 7, average 10.7; within 10 places 226, within 25 328, over 50: 5 (max 60). Top 10 overlap 9, top 25 23, top 50 45, top 100 93.
- Known difference: our ratings are spread 1.3x wider than his. His Barthag column confirms the 11.5 exponent. Tempo and WAB were not on the phone page, so they are unchecked.
- His records also count games outside Division I. His table is not stored in this repo. Close to T-Rank says the rating is built right; it is not evidence of a betting edge.

## Dec 25, 2026 (user: improve to a 100% T-Rank match) - closer copy = worse predictions; rating NOT changed
- 1,463 random settings + 15 single changes (prior strength/size, extra pull to average, blowout damping two ways, home edge, recency). Picked on half the teams, scored on the other half: rank agreement 0.9909 vs 0.9898 before. All teams 0.9915 vs 0.9894.
  Best copy: rho .6, G0 3, home .008, margin cap 80, blowout damping 80, no recency. Mean level gap 1.4 vs 2.2 points per 100. Adding games against non-D1 teams made it worse (0.982-0.987).
- The copy predicts worse than ours: 2025-26 9.917 vs 9.786 (+0.131 +-0.037), 2026-27 10.871 vs 10.612 (+0.259 +-0.084). This is our imitation, not a test of T-Rank itself.
- Leftover gap (sd 1.9 points per 100) is not explained by last season's rating (r 0.00); likely his roster-based preseason and private formula (not proven). STOP tuning toward T-Rank; judge changes by prediction error only.

## Dec 25, 2026 (user request) - TR1 BACKTEST of our T-Rank-style women's rating vs ESPN/DraftKings lines (tr_bt.py, tr_adj.py, tr_fin.py; 0 credits). -110 assumed; opens are ESPN's recorded opens, not proven bettable.
- PRIMARY (3+ points off the open, frozen rating): 2025-26 140-106 (56.9%), 2026-27 106-73 (59.2%), pooled 246-179, 57.9% [53.8,61.9], +44.6u, ROI +10.5%, move +1.74. Blind favorites in the same games 235-190 (55.3%), move +1.72. W2 rule 332-257 (56.4%).
  Meets the written rule, but the line-move part only by 0.02 (a tie), and in 2026-27 blind favorites did better (112-67). 2024-25 (scale fitted there) 183-113.
- Number got: 1 point worse 57.2%, 2 worse 53.9%. Ratings 2 days staler: 57.7% (no sign of using future results).
- Miss on lined games, ours / open / close: 2025-26 10.09 / 10.07 / 9.92; 2026-27 10.67 / 10.78 / 10.18. Weight beyond the open 0.44 +-0.16 (real information); beyond the close 0.12 +-0.17 (none shown).
- ADJUSTMENTS (chosen on 2024-25 margin error over all games): A blend with W2, B extra scale for mismatches, C scale + home edge by month, D blend with the open. C was best and lowers the miss in both later seasons: 9.770 -> 9.735 (-0.035 +-0.022), 10.601 -> 10.579 (-0.022 +-0.045). KEPT C.
  Scale/home by month: Nov 1.110/3.95, Dec 1.065/3.04, Jan .967/2.68, Feb .993/2.44, Mar-Apr 1.009/3.30 (tr_month_scale.json). (D missed less on lined games, but it leans on the open itself, so it is not a separate opinion.)
- ADJUSTED, 3+ off the open: 2025-26 131-88 (59.8%), 2026-27 122-76 (61.6%), pooled 253-164, 60.7% [56.9,64.4], +66.0u, ROI +15.8%; 1 worse 58.8%, 2 worse 55.4%. Blind favorites same games 55.4%. Move 0.27 points more than blind favorites [-0.01,+0.56].
  The gain from 57.9% to 60.7% comes from swapping about 85 bets, so expect less than that forward. The adjusted version was looked at on the same seasons as the first; only new games are a clean test.
- Tally +5 (~288).

## Dec 26, 2026 — daily run (4:55 AM ET)
PROTECT: watchdog lists no problems. 400 runs since Dec 25 22:03 UTC: 2 failures (NBL lines, NBA bump at 06:23 UTC, right after another session's workflow change; both have succeeded since). audit_ledgers: 0 real errors (same 6 BetRivers rows). Nothing stuck.
BUG FIXED (live, budget only; no rule, price, threshold or stake changed): the 3,000-credit floor was judged on an OLD number. ev_ledger.credits_left moves only on the scanner's own paid calls and said 3,787, while 3,576 were really left (nbl_lines free read 07:56 UTC;
  watchdog read 09:58 UTC). So the low-credit alert would have come late, the scanner's daily check limit was too high, and the morning, night and early Totals checks could have spent below the floor. Worse: a night/early/injury ledger that stored a number at the floor returned
  before calling, so it could never see the Jan 1 reset, and those Totals bets would have stayed blocked. New auto/credits.mjs reads the real balance free (/v4/sports) for ev_scan, morning, night (also used by early), inj_test and health; the stored number is only the fallback.
  Checks: health, night, early, morning tests 0 failed (3 mocks updated for the free read, 2 new cases: reset, old high number); scanner mock ok/oamiss/oa502 all exit 0 with the same picks as before; ev-scan-now run 51931457411 succeeded, though in quiet hours (no paid check was exercised).
  daily_status CREDIT PACE uses the freshest balance too.
CREDITS: 3,576 left. Dec 25 (01:13 UTC to 24 h later) used ~210: NBA props ~89, injury test 9, NBL ~8, the rest mostly boost checks. Room to Jan 1 = 576 = ~103 a day. Research spend: 0. Injury paper test set to 0 credits until Jan 1 (cap lowered, comes back to 9 by itself).
  Floor likely ~Dec 30-31; sooner with many boost checks. At the floor all live checks stop, including the $15 Totals bets.
WIND (real half bets): 2-1. GB-CHI Under 47.5 -105 WON (19-21). DK close 47.5, Pinnacle 48 at the alert -> 47.5 (-102/-110) at the close: number equal, price ~-0.6% vs the no-vig close. Forecast 14.3 mph, observed 13.7. Forecast vs observed on the 3 bets: 13.4/15.5, 10.3/9.1, 14.3/13.7.
RESULTS (5b): real scanner bets 31-16, +11.5u; true-close CLV power-ML -0.5% [-2.0,+1.0] (n=41), no new real scanner bet. Live totals alerts still n=26, -1.3%. Holdout unchanged (best 'drop FD' +1.1% vs +0.8%, n=50, noise). NO PROPOSAL.
  Props by stat (P26, 1 look, 4 groups): points 50-32 +16.9%, assists 24-27 -13.7%, rebounds 20-21 -8.9%, threes 24-36 -21.5%. Time split (first 60% / last 40%): points +22.0% then +11.1% [-14,+36] (22-16), threes -16.1% then -29.6%.
  But price vs the US no-vig close at the same line is negative everywhere: points late -4.4% +-0.9 (n=25), all late -4.8% +-1.0 (n=68). A win rate without price is what luck looks like. Not proposed. Placed: points 34-25, rebounds 10-10, assists 6-8, threes 0.
  Prop price quality: US -3.8% +-1.0 (n=115), Pinnacle -4.5% +-1.8 (n=48). Big 41-30 (+5.7%) / small 39-52 (-18.2%). BET NOW 3-4 / WAIT 11-6. NBA props placed since Dec 21: 12 graded of the 100 needed for the stake review.
OPEN THREADS: who_moved 13 (0.0%) vs 25 (-0.6%), unchanged. gap_life n=133, CLV +0.1%, median life 6.4 min. Injury-speed: 6 events, follow-up prices still all negative. Gap test 1-6 (8%+ 1-2). First two-book lock seen: Curry threes 4.5, 0.7%, listed at 2 looks (paper).
  EARLY-LINE WATCHER WORKS: first 8 openers truly caught (NBA, Dec 26 slate). DraftKings posted first in 7 of 8, FanDuel 28-91 min later (one 6 min earlier). FanDuel's first spread was the same in 6 of 8, 1 point off in 2; its total the same in 5, 1 lower in 3. n=8, description only.
  No college games Dec 26. Women's tests had no games. Talisman 0 usable games so far; next slate Dec 27-28.
CONTEST: SKIPPED (private repo not attached; third day). No idea tested, no score change. Sunday's GitHub sweep (Dec 27) will be skipped for the same reason.

## Dec 27, 2026 — daily run (4:55 AM ET, Sunday)
PROTECT: watchdog lists no problems; 700 runs since Dec 26 16:39 UTC, 0 failures (cancelled "Early totals" runs = replaced by the next one in the queue). audit_ledgers: 0 real errors. Nothing stuck > 2 days that has a result
  (Kuminga threes Under of Dec 25: no box-score stat, voids by itself at 48 h; Chase Brown rush yards test: same).
BUG FIXED 1 (records only; no rule, price, stake or alert changed): a bet sent at a live price that differed from the feed price, and test-book picks checked live, were GRADED at the live price but their closing-line value
  (pin_clv_ev, clv_ev, kal_clv_ev) used the old feed price. ev_scan.mjs now uses the graded price for both. 22 stored rows recomputed (2 in ev, 1 in pin, 19 in test books). Test-book stored CLV +2.0% -> +1.4% (n=246). The headline true-close
  numbers (clv_recheck gprice) were already right. LINE-GAP BAND lines use the graded price too. Checks: scanner mock ok/oamiss/oa502 exit 0; ev-scan-now run 52091433651 succeeded (quiet hours, no picks graded in it).
BUG FIXED 2 (display only): settled boost bets never left the "Your bets" list, because boost ticks have no ledger. auto/clear_bets.py now matches them to his uploaded results with the app's own rule: 7 settled ones cleared, 6 without a result stay.
ALERT REVIEW, Wizards ML Dec 26 (n=1): official report moved Davis and George from Questionable to Out at 12:00 ET. FanDuel +188 (11:41) -> +250 (12:05 poll) -> +315 (live check 12:07); bet365 moved by 12:08; Pinnacle's last seen number was +190 at 11:59 and
  +242 at the next poll, 12:14. The scanner compared +315 with +190 = "38.5% edge". He marked it gone at 12:10. Against Pinnacle's close (28.7%) +315 would have been +19%, so FanDuel overshot, but it could not be bet. Our Pinnacle polls are ~15 min apart, so this
  does NOT show FanDuel beat Pinnacle to the news. Gap found: the 25% "too good to be true" limit is applied to the feed price, not to the live-checked price of a both-agree bet. 1 of 54 alerted bets with a stored edge was over 15%. Logged as a watch item, not changed (a new limit needs his yes).
CREDITS: 3,426 left at 08:45 UTC. ~150 used in the 25 h since the Dec 26 read (NBA props 117 by its own ledger). Room to keep 3,000: 426 = ~93 a day. New prop games stop being bought near 3,200 by the existing rule. Research spend 0.
RESULTS (5b): real scanner bets 31-16, +11.5u; true-close CLV power-ML -0.5% [-2.0,+1.0] (n=41): unchanged. Live totals alerts n=26, -1.3%, unchanged. Holdout (74): best 'drop DK' +1.1% vs +0.9% (n=69), noise; MLs +1.5% but n=26, too few. NO PROPOSAL.
  NBA props placed Dec 26: 4-3, +0.78u. Placed since Dec 21: 11-8, +2.2u (n=19 of the 100 needed). All tests: big 40-37 (-2.7u), small 40-50 (-14.7u), points 54-36 (+13.5u), other stats 69-87 (-26.0u). Price vs the US no-vig close -4.0% +-0.9 (n=137), Pinnacle -4.1% +-1.7 (n=63): still paying too much.
  Gap paper 8%+ 1-3, 5-8% 1-6. 2-3% limit bets (limit3) 1-1. ARGON (separate) 2-2.
OPEN THREADS: who_moved 13 (0.0%) vs 25 (-0.6%), unchanged. NFL wind 2-1, none open. Morning/night totals 0 bets; early totals 1 open (Syracuse-FSU Under 160.5, Dec 29). College games return Dec 28 on.
OPENERS (line_watch, NBA, 20 games with both books caught; description, 0 looks): next-day lines appear mostly 7:45-9:20 PM ET. DraftKings first in 16 of 20 (spreads) and 17 of 20 (totals), median gap 10 min. FanDuel's first number equals DraftKings' in 16 of 20 spreads and 11 of 20 totals.
CONTEST: SKIPPED (private repo not attached; fourth day). Sunday GitHub sweep SKIPPED for the same reason.
CHECKED: yesterday's credit-floor fix works in the daytime: the 12:07 PM ET live check returned HTTP 200 and read 3,509 credits left, 1 of 28 checks used that day.

- Dec 27 (user yes): NFL wind rule skips SoFi Stadium. ESPN flags it as outdoor but the roof is fixed; Chiefs @ Chargers (Jan 2) showed a 10 mph forecast and could have sent a false alert. No past wind bet was there. NOT checked: whether the backtest (483 games) counted SoFi games as outdoor.

## Dec 28, 2026 — daily run (Mon 4:55 AM ET). Records, bets and stakes for this day are in the locked research_private.json (findings).
PROTECT: GitHub's scheduled jobs almost stopped after ~03:00 UTC (3 runs from 03:00 to 05:59 against ~40 on a normal night; 1 from 06:00 to 10:15 against ~35). It began before the 06:42 disable/enable and the 09:40 re-register push, so the lock switch alone does not explain it; cause not known.
  Jobs started by hand still run. Missed free jobs were run by hand: live-tests grade, NBA props grade, alt-line grade, injury-report archive (Dec 27), season prop history (Dec 26-27). A one-time check is set for 7:01 AM ET to start the scanner if its timer is still dead. The watchdog runs on the same timers, so it could not warn about this.
  No scanner, pricing or grading bug found. audit_ledgers: the only new rows are one pick graded at its live-checked price, by design.
PRIVACY: the handoff note moved into the locked file; RESEARCH_STATE.md is now a pointer. Older entries in this folder still show past records in readable form (his call).
STUDY BP1 (his request): are boosted parlays worth the risk? See EXPLORATION_LOG BP1. Short answer: straight bet by default.
LATENCY (repeat at more data): on DraftKings and FanDuel, lines that had not yet followed a Pinnacle move still beat the closing LINE in 73% of games, but the bet was worth -1.9% +-0.4 after the price (n=786, 299 games; last part of the data 72%, -1.9%). Same verdict as before: ruled out.
  Median life of an alert-size gap 6.3 min (n=157); 55% still open after 6 min, 29% after 15.
OPENERS (line_watch): men's college openers are now caught: 12, mostly FanDuel, Sunday 8-10 AM ET, median 34 h before tip. Women's 2. NBA 23 games with both books: DraftKings first in 18 (spreads) and 19 (totals), median gap 10 min. Description only.
CREDITS: research spend 0 (balance is within 50 of the 3,000 research floor).
CONTEST and Sunday GitHub sweep: SKIPPED (private repo not attached to scheduled runs; fifth day).
- TIMER CHECK 7:01 AM ET: still 0 scheduled runs since 09:00 UTC. The scanner, early, night and line watchers and the props scan were already started by hand at 6:59 AM ET from another chat, which also owns the later hand starts (next 9:33 AM ET, morning Totals). This run started only the watchdog, both women's models and the tick collector. NEXT RUN: count event=schedule runs first; if still dead, repeat and press for the always-on starter (needs his yes).

## 2026-12-29 daily run (public part; records are in the locked file)
- BUG FIXED (lock): the scrambled files are compressed first, and Node versions compress the same text to different bytes. Git then showed a change that was not there (bet_checks.json), and pull --rebase in clear_bets.py stopped halfway. auto/lock.mjs now returns the saved bytes when the text is unchanged. Text that did change is still scrambled anew. lock_test.py 15/15, lock_chat_test.sh 23/23.
- STARTER works: jobs ran on time overnight, no failures.
- OP2 FIRST LINES (free feed, only lines truly caught appearing; men's games mostly Dec 28 for Dec 29; description, not a test):
  men's totals, DraftKings n=52: median 26 h before tip; 77% still there after 5 minutes, 35% gone within 15 minutes, 52% within an hour. FanDuel n=62: 98% after 5 minutes, 10% gone within 15, 21% within an hour.
  men's spreads: DraftKings gone within 15 minutes 18% (49), FanDuel 3% (62). DraftKings was first on 34 of 52 totals; median gap between the books 28 minutes. Busiest hours Mon 3 PM and 9 PM ET.
  31 games opened with different totals: DraftKings moved toward FanDuel's first number in 23, FanDuel toward DraftKings' in 7. In most of them DraftKings had already moved before FanDuel posted, so this is mainly FanDuel copying a corrected number, not a bet. Only 8 were still bettable at DraftKings: 5 moved toward FanDuel, 1 away, 2 did not. Two days of games, latest price not always the close: too few to judge.
  Women's: DraftKings n=9, FanDuel n=5: too few. NBA n=32: first numbers match in most games; 88% of DraftKings totals last 5 minutes.
- Credits: research 0.

- STAKE RULE (Dec 29, user yes): $30 is the standard bet; a scanner bet at +120 or longer is a half bet, because the same edge is worth less at long odds (half-Kelly). auto/ev_scan.mjs stakeFor. Which picks qualify is unchanged.

## 2026-12-30 (night session with him): scan times
- Scanner loop 154 s -> about 94 s (ev-scan.yml), with a brake for rate limits; Action Network errors now print their HTTP code. Reason: 24% of price edges are gone within 3 minutes. No rule, stake, hour or credit cap changed; live checks stay under their daily cap.
- NBA props timing: early looks price better in the replay, but the replay knows later news. Tracked live from now on (PROP TIMING). See EXPLORATION_LOG SC1.

## 2026-12-30 daily run (public part; records are in the locked file)
- BUG FIXED (ARGON): the MacFax ratings page changed its table layout (now sent column by column), so the refresh read 0 teams and ARGON kept its Dec 28 ratings. auto/argon.mjs reads both layouts, and only when the page heading names this season. Checked: 365 of 365 teams matched, offence ratings differ from the saved ones by 0.13 on average (rms), wrong season returns nothing; live run saved Dec 30 ratings. No rule, stake or alert changed.
- TESTS FIXED: small_bet_gate.sh and argon_isolation.sh failed since the lock because they read scrambled files (tests/open_state.mjs opens them); the first also failed in quiet hours (tests/midday.mjs). Both pass.
- J8 RE-TEST FAIL (674 NBA props): public projections add nothing to the price. UB1 FAIL (21,002 props): Unders win about 1 point more than priced, still about -2.5% after the vig. See EXPLORATION_LOG.
- 'Who moved last' filter: rule not met, closed.
- Credits: research 0.

## 2026-12-31 daily run (public part; records are in the locked file)
- BUG FIXED (ARGON): the MacFax ratings page dropped the heading that named its season, so today's refresh read 0 teams and ARGON kept the Dec 30 ratings. The reader now also accepts the page's own 'current season' marker together with a 'Through <date>' no older than 14 days. Checked on the live page: 365 of 365 teams; asking for last season or a stale date returns nothing. No rule, stake or alert changed.
- PR1: Pinnacle's basketball moves do not go back on average (730 moves), so edges priced just after a move are not overstated for that reason. See EXPLORATION_LOG.
- Scanner speed (first full day after the change): 222 passes in the morning window (about 93 s each), 190 in the afternoon and evening one; no 403, 429 or failed pass.
- Gap life rerun: median 6.3 minutes (n=217), 53% open after 6 minutes, 31% after 15. Unchanged.
- Credits: research 0.
- RULE (user yes, Dec 31): the scanner bets a men's college total at DraftKings only at a 4%+ edge; FanDuel and Fanatics stay at 2.5%. auto/bet_rules.mjs, test tests/dk_total_gate.sh. App v10.42.1 shows the right reason for a pick held back by it.
- RULE CHANGED (user yes, Dec 31, later the same day): scanner college totals need a 4%+ edge at every book, not only DraftKings (study DK1: DraftKings was not the problem). Test tests/total_edge_gate.sh; app v10.42.3.
- RULE CHANGED (user, Dec 31): NBA props picked from the FantasyPros number are paper only (notify.json nba_fp_props). App v10.42.6: they left the Picks tab and are marked PAPER TEST on the FP tab; no alert, no stake. 'Line wasn't there' no longer brings them back.
- RULE CHANGED BACK (user, Dec 31, about 20 minutes later): NBA props from the FantasyPros number are BET NOW again, $30 each (notify.json nba_fp_props live, nba_props_stake full), after study WHY1.
- RULE (user yes, Dec 31): an NBA prop held for a questionable 20+ minute teammate that clears under 2 hours before tip is a paper pick, not a bet (study LATE1; auto/prop_injury.mjs lateClear). App v10.42.8.

## Dec 31, 2026: NHL shots on goal (branch claude/nhl-sog, research/nhl_sog)
- FREE PRICE HISTORY: ESPN core API `.../events/{id}/competitions/{id}/odds/{100|58}/propBets?limit=1000` keeps past player props with opening and latest price. Shots on goal: DraftKings (100) all of 2026-27, almost none Dec 2025-Apr 2026; ESPN BET (58) Oct-Nov 2025, where the "latest" price is after the game, so use the opening one. DraftKings rows have no side: the over comes first. Likely works for other props and sports.
- Projection beats DraftKings' opening shots price but is not proven against the last price before puck drop, and showed nothing on ESPN BET. Paper tests: opening price (free feed) and near game time.
- Tested and dropped: opposing goalie, win chance, game total. Teammates out matters little once recent ice time is known.

## 2027-01-01
- RULE (user yes): scanner men's college totals are half bets until 30 alerts under the 4% rule beat Pinnacle's close on average; the 1.5-unit size is off. auto/bet_rules.mjs, test tests/total_edge_gate.sh. Night, morning and early totals unchanged.

## 2027-01-01 daily run (public part; records are in the locked file)
- NHL SHOTS ON GOAL (SOG1, SOG2): our projection beats DraftKings' first price, confirmed with timed prices and judged by another book, but DraftKings posts around 3 AM ET and the edge is gone by 7 AM at the normal setting. A stricter 7 AM version is now a free paper test (read once at 150).
- OTHER PROPS (PROP2): 72 looks at NBA and NHL first prices, none passed. Soft first prices are not general; the shots projection is what matters.
- ARENA COUNTING (RINK1): fail.
- BUG FIXED (paper test only): in auto/nhl_sog.py one game without prices stopped the free check of every other game for most of the night. Test added.
- NEW DATA (free): DraftKings first and last prop prices with box scores for 597 NHL and 506 NBA games; timed shots prices for 303 NHL games. espn-props.yml, odds-data papi_props/espn and papi_props/nhl.
- Credits: research 0.

## 2027-01-01, second daily run, 9 AM ET (public part)
- The scheduled run can reach the private research repo again: idea contest and GitHub sweep are running.
- Contest idea 0101-c1, private: fail. The parked first-totals lead (DraftKings against FanDuel) is closed: too few cases.
- NEW FREE SOURCE (read only, no license): github.com/jaredpatchett/WCBB-Model data/hist_odds, women's college spreads and totals at the US books, 3 to 5 looks a day since Nov 2024.
- No change to any live rule. Credits: research 0.

## 2027-01-02 daily run (public part; records are in the locked file)
- PROTECT: no live bug found. Starter and watchdog clean. One NBA prop had waited for a result because the player was ruled out ill before tip; set to void.
- CHECKED: Pinnacle matched 137 of 185 games in the scanner. Not a naming bug: Pinnacle really had not listed the others that evening. Five schools are spelled differently there (UCF, UTSA, Louisiana, Ole Miss, SMU), and each game still matches through the other team and the start time. Two such schools in one game would be missed; not changed, rare.
- CHECKED: the two half bets logged at 21:54 UTC on Jan 1 went out before Pinnacle listed those games (first seen about 01:00 UTC on Jan 2), as the rule says.
- Contest idea 0102-c1, private: fail. No change to any live rule. Credits: research 0.
