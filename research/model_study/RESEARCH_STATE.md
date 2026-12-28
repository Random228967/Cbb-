# Research state (handoff between daily runs)

Read this FIRST every run, then FINDINGS.md, EXPLORATION_LOG.md and SCOUTING_LOG.md. Rewrite it at the END of every run (< ~150 lines: current threads,
not history; history goes in FINDINGS.md / EXPLORATION_LOG.md). The stored daily prompt (updated Dec 23) wins over older notes here.

## Last updated
2026-12-27 daily run (Sun 4:55 AM ET). Previous: Dec 26 daily run + Dec 26 interactive sessions.
Dec 27: FIXED closing-line value scored at the old feed price instead of the graded price (ev_scan.mjs; 22 rows recomputed) and settled boosts not clearing off Your bets (clear_bets.py). 0 credits spent; contest and Sunday sweep skipped.
CHECKED: the Dec 26 credit-floor fix works (daytime live check read 3,509, the real balance). CHECK NEXT RUN: season-props first 10:10 UTC scheduled run (Dec 27) green?
BLOCKED: scheduled runs get 403 on Random228967/deep-edge-research, so NO contest and NO Sunday GitHub sweep (Dec 27 missed; do it in the first run that can) until he recreates the scheduled task from a new chat
with BOTH repos added. Do not retry add_repo in a run; do not run the contest in public.

## NBA PROJECTION CONTEST: DONE (his request, run in chat Dec 26 evening; do not redo)
- Free sources vs FantasyPros, 3 rounds. Best combined projection misses ~3% less than FantasyPros on held-out games; it does NOT beat the market price (log loss 0.6872 vs 0.6864, 5,491 props). FantasyPros 0.7143.
- Details, rules and code are private (deep-edge-research, projections/RULE.md). Summary is in Betting Lab claude/lessons_learned.md. No live change. Any daily paper test waits on his yes.

## NBA PROPS VS THE SPORTSBOOK PRICE: CONTEST DONE Dec 26-27 (his request, run in chat; do not redo)
- Result, rules, code and a daily PAPER test are private (deep-edge-research, market_contest/). Never describe the method here. Summary: Betting Lab claude/lessons_learned.md. No live change.
- season-props.yml now runs daily 10:10 UTC (free price history to odds-data papi_props/). Each run: check it is green and yesterday's games were added; the private paper test needs it.

## RULES CHANGED Dec 23 (user, via the 7:32 AM one-off run note)
- EVIDENCE BAR for going live = 100 graded picks (was 200), still with better out-of-sample log loss or Brier score, positive average CLV, and his yes.
  (Pre-registered study sizes, e.g. the 200-prop judge test in thread 9b, are separate study designs and are unchanged.)
- Another session owns the small-conference men's totals paper test (MEAC included): do NOT create/edit auto/meac.py, auto/smallconf*, smallconf_*.json,
  .github/workflows/smallconf.yml or nuRenderMeac in index.html, and no small-conference ratings study. Its results are in Betting Lab claude/lessons_learned.md.
- Pull + rebase before every push (other sessions commit to main). Men's totals review is done (unders not a confirmed weakness; DK totals weaker than FD =
  lead waiting on his yes): don't redo.
- The Projects tool (Betting Lab) was not available in the Dec 23 runs, so the scouting entry is in the repo only.

## CREDITS
- odds_api switch: auto/notify.json "on" (user turned it back on Dec 22). "off" = no job spends credits.
- LIMIT LOWERED (user yes, Dec 27): scanner and Totals bets may spend down to 2,500, props and boosts to 2,600, through Dec 31; 3,000 again by itself on Jan 1 (auto/credits.mjs). Paper tests and RESEARCH still stop at 3,000. Boost checks: about 40 credits a day at most.
- RESET = 1st OF EVERY MONTH. 3,426 left Dec 27 08:45 UTC (free read). ~150 used the day before (NBA props 117). Max ~93/day to end above 3,000 on Jan 1; new prop games stop near 3,200, floor possible ~Dec 30-31; at the floor ALL live checks stop, Totals half bets too.
  Trust the watchdog log or nbl_lines.json 'remaining', not ev_ledger.credits_left.
- Research budget (user, Dec 23): <= 15/run through Dec 31; from Jan 1 <= 100/run, <= 200 on Sundays. Kill-checks first. Spend 0 if the projection ends < 3,000.
- Paper caps now: deriv 0, fp_timing 0, soccer 0, inj 0 until Jan 1 (then 9 by itself), alt 2, closes 10. Lowering is allowed; raising needs his yes.

## Quick start each run
- `python3 research/model_study/daily_status.py` (repo root; needs /tmp/od) and `python3 research/model_study/results_breakdown.py` (step 5b + holdout).
- `python3 research/model_study/audit_ledgers.py` (re-grades everything; BetRivers test-book rows at live-checked price are by design).
- Data: `git worktree add -f /tmp/od origin/odds-data`. Hist: `python3 research/model_study/hb.py` -> /tmp/model/hist_cands.pkl.
- Probe: commit auto/<script> (+ prompt file), PUSH (pull --rebase first!), then dispatch probe.yml; logs via `gh api .../runs/<id>/logs` (zip). Delete after.
- Trust CLV only on alerted/verified picks (shadow prices are often phantom). Use clv_power.py (power no-vig) for any ML/underdog CLV claim.

## Live and real-money
- Real scanner bets 31-16 +11.5u (Dec 27), true-close CLV power-ML -0.5% [-2.0,+1.0] (n=41) = no measurable edge yet.
- agree_alerts = "totals" (user, Dec 22: keep men's college TOTALS); MLs paused (25-alert rule Dec 21); college spreads "paper" (Dec 20).
  daily_status splits those alerts by market: live TOTALS n=26, true-close CLV -1.3%. At n=30: report with an interval; if clearly below 0, propose pausing (his call).
- AGREE_PIN 2.5%. Line-gap guard 2.0 pts (MAX_GAP). LINE-GAP BAND lines in daily_status; revisit when every band has n >= 30.
- UNIT = $30, half = $15. Props: NBA props live at the same rules (user Dec 21: "leave them as is ... check against the pinnacle lines"); DO NOT re-propose
  pausing without materially new data. N1 PRICE GATE -2% vs US no-vig median live (fp_tab). Pinnacle prop coverage is thin; report it.
- FANATICS availability 1/49 (Dec 20). Re-read at 10 real Fanatics attempts. Bets ticked after tip-off are excluded from the real record.
- real_bets.json = his book exports. Loaded through Dec 26 (from his Dec 27 recording); open: Syracuse-FSU Under 160.5, $40 (not $15). When it settles, update that same row. boost_ledger.json now holds results for boosts he placed Dec 23-25. Dec 19 export incomplete -> ask him for the Dec 19 history (still open).
- fp_ledger REVIEW: none open (Wiggins and Duren of Dec 20 set VOID Dec 25; his export shows both stakes returned).

## Standing permission (user, Dec 15)
- Fix clear bugs yourself, INCLUDING live-scanner pricing math (back with data, verify with ev-scan-now, log + report). Strategy/thresholds/markets/stakes/hours need his yes.

## PENDING PROPOSALS (need the user's yes)
- POWER NO-VIG as the reported measure for MLs (pending since Dec 21): changes reported dog EV/CLV ~2 pts, not which picks are better.
- WATCH (not proposed, n=1): both-agree bets have no upper limit on the LIVE edge (feed price has 25%). Wizards ML Dec 26: 38% 'edge' = FanDuel moved on injury news, our last Pinnacle number was older; gone in 3 min. Decide at 5 cases with live edge > 15%.
- Step 5b Dec 25, 26 and 27: NO strategy change proposed (no group with n >= 30 beats the current rule on holdout CLV beyond noise; best 'drop DK' +1.1% vs +0.9%, n=69).
- Advice stands: attempt bets within ~5 min of the alert (fill 12/12 vs 25/34 later).

## Open threads (in order; exact next step)
0. DO FIRST - HIS REQUEST (asked Dec 27 night): ARE THE BOOSTED PARLAYS WORTH THE RISK? Analysis only, 0 credits, no rule change. It is not the run's one new idea. Write the rule before computing.
   a) His real boosted bets (real_bets.json, boost_ledger.json): parlays vs straight bets: n, record, average odds, units and dollars, range, boost size, legs, same-game or not. Leave out PROVISIONAL and unsettled rows, or show them apart.
   b) What each parlay was worth when placed: fair chance per leg (LOWER of market no-vig and past hit rate, legs' correlation included), the book's extra cut on same-game parlays, then the boost. Give the smallest boost that covers the cut, by book and by number of legs. Say where prices are missing.
   c) Same token, same stake: best allowed parlay vs best allowed straight bet. Compare expected profit, win rate, longest losing run and chance of being down after 50 and 100 boosts. Note tokens that REQUIRE a parlay: there the choice is parlay or skip.
   d) Count what they cost: price-check credits, and stakes above his $30 full bet.
   Known so far, do not redo: straight boosts at -200 to -140 (B1/B2, EXPLORATION_LOG Dec 22), 25% check (Betting Lab lessons_learned), "profit-boost parlays" under Ruled out (say what that test covered and what it did not).
   Answer him in plain words: take, skip or only when (boost size, legs, price). A new rule needs his yes. Then delete this item.
1. W2 NCAAW MODEL PAPER TEST (auto/ncaaw_model.py, ncaaw-model.yml every 30 min, free) -> ncaaw_model.json / ncaaw_today.json (app tab "Women").
   2-2 (n=4), avg move +0.25. No games until ~Dec 28. Each run: record, share of lines unchanged at 7:30, avg move; pre-registered read in the file header
   (stop at 50 if move <= 0; read at 100). Each morning with games: WebSearch players missing for paper picks -> one-line sourced note in ncaaw_notes.json.
   Do not tell him to bet model-only picks before the read. NEW Dec 23: research/ncaaw/talisman.json (Talisman Red first/last predictions; works, timer fixed Dec 24: check new games appear ~Dec 25-28). When 100+ games have
   (Dec 25: rows saved after tip were dropped and the collector fixed; 0 usable games so far.) W2 READ MUST ALSO compare its move with blind favorites at the open (+1.72 pts, n=180, Dec 2-23).
   DK open+close: PRE-REGISTER then test "TR and W2 both >= 3 pts off the DK open, same side" vs the close.
00. APP v10.28.0 (his yes, Dec 23): college moneylines paper on every path (notify.json college_moneylines); NBA props half bets (nba_props_stake); bet_checks.json entries can hold got={line,price,stake,book} = the number he really got (use it, not the alert number, for his real results and CLV);
   "Your bets" card on Picks (display only); watchdog auto/health.mjs + health.yml every 30 min -> health.json (check it first each run). REVIEW NBA prop stake once 100+ props placed since Dec 21 are graded: back to full only if average CLV > 0.
02. YOUR BETS CARD (his request, Dec 23, v10.31): lists every bet of the day (ticks + real_bets.json uploads) with Won/Lost. EVERY NIGHTLY RUN must clear yesterday's finished bets: daily_status.py does it (auto/clear_bets.py push); check its last line says cleared/saved, else run it by hand. Unsettled bets stay until their result is in. No record is changed.
01. NBA PROP LIMIT (his yes, Dec 23): daily new-game cap 35 -> 64 credits (all games), 12 more late re-check credits for tips 8:45 PM ET+, extra scan at 7:55 PM ET (lands ~8:30). Past the old 35, games are bought only while credits_left > 3,000 + 40 x days to the 1st. Don't lower without asking.
0. MORNING TOTALS = LIVE HALF BETS ($15, his yes Dec 23). Public side: auto/morning.mjs, morning_numbers.json, morning_ledger.json, app tab Totals. The method is PRIVATE (deep-edge-research, ras/README.md): never describe it here.
   A 7:06 AM ET scheduled task makes the numbers. Every run: did it publish today, did the 9:30-11:30 checks run, were alerts delivered, how many numbers were gone at the live check (today.gone), record and line value.
   No setting changes before 100 graded bets. It stops itself at 30 if line value <= 0. Mornings only (afternoons tested at break-even). ev_scan.mjs may never alert the other side of an open morning bet.
0b. NIGHT-BEFORE TOTALS = LIVE HALF BETS ($15, his yes Dec 23, separate record). auto/night.mjs, night_numbers.json, night_ledger.json, night_seen.json, same Totals tab. Same private method, same frozen settings, own stop at 30. First possible: Dec 26 for Dec 27 games. Check: openers caught, live check agreeing, alert delivered.
1a. OUR T-RANK-STYLE WOMEN'S RATING (Dec 25, his request; research/ncaaw/trank_style.py): beats W2 on margin error in 2025-26 and 2026-27. CHECKED Dec 25 against the real T-Rank: rank agreement 0.989 (n=363). BACKTESTED Dec 25 (TR1): 3+ off the open 57.9% [53.8,61.9] n=425, with monthly scale (tr_month_scale.json, now part of the model) 60.7% n=417; no value beyond the close. Freeze it: no more tuning on 2024-27; next evidence = new games only. A separate paper test (with Warren Nolan Elo and Talisman Red) needs his yes; never scrape barttorvik.com (blocks bots).
1a2. WOMEN'S MODEL 2 PAPER TEST (his yes, Dec 25): auto/ncaaw_trank.py, ncaaw-trank.yml (:26/:56), ncaaw_trank.json; rules in the file header. Records: open (MAIN), blend (+ Warren Nolan Elo + Talisman), morning (side by side with W2). FROZEN.
   Each run: is `through` = yesterday, any unmatched Warren Nolan names, picks logged, record, vs_fav; `miss` = our margin error vs W2 on the same games. Read at 100; dead at 50 if vs_fav <= 0. First games ~Dec 27-28. Backtest reference: picks moved +1.7 / +2.9 (2025-26 / 2026-27) vs all favorites +0.6 / +2.0.
1b. NEW PAPER TESTS (user yes, Dec 23): women's OPENING LINES (auto/line_watch.py -> line_watch.json) and women's STARS OUT (auto/ncaaw_absence.py -> ncaaw_absence.json). Rules in the file headers; read at 100, dead at 50 if
   average move <= 0. On mornings with women's games: WebSearch the stars in ncaaw_absence.json 'watch'; anyone reported OUT since her last game goes in ncaaw_out.json {"out":[{"player","status":"out","seen":ISO time,"src","url"}]}.
   Check the watcher ran all day (gaps = missed openers). Dec 27: 20 NBA games with both openers caught (DK first 16-17 of 20, median gap 10 min, mostly 7:45-9:20 PM ET); 0 college ones yet (Dec 27 has 3 college games, no lines when last read). If still 0 college after the Dec 27-28 slates, debug it. ~Dec 30: from line_watch.json report true opening hours and how long first numbers last, by book, men and women.
   PAPER TEST LIST (user wants it kept current): edit auto/paper_tests.py whenever a test starts, pauses or ends -> paper_tests.json (app, Results tab) + PAPER_TESTS.md.
2. W1 FRIEND'S NCAAW PICKS (top lead: 34-0-6 vs close, +2.9 pts, n=40). He pastes them; never publish before tip; never commit them. Log time received,
   number then, number bet, skipped ones too. Free paper test of DK NCAAW opens/moves needs his OK (not asked yet in a run; ask in the summary only once).
3. L1b evening AGREE-size gaps still up at 5 min (from Dec 22 on): read at n >= 30 with gap_life.py + L1 snippet. Dec 25: 5 of 30 (no college games Dec 24-26), so more likely ~Jan 8-12.
4. EXECUTION: who_moved.py each run. Pre-registered: 'book moved last' CLV < 0 and 'pinnacle moved last' > 0 at >= 15 each -> propose filter.
   Dec 26: 13 (0.0%) vs 25 (-0.6%), unchanged -> wait.
5. ALT-LINE PAPER TEST (alt_ledger.json, <= 2 credits/day): kill rule after 20 rows with lag <= 10 min and main edge >= 2%: median +1.5..+4.5 rung edge < 1% -> dead.
   Dec 24: 3 of 20 rows. Check alt-test runs exist each run.
6. N2 INJURY-SPEED PAPER (inj_ledger.json, <= 9/day): 6 events (5 nba, 1 espn), priced rows all negative; paused to Jan 1 for credits. Dead if mean ev15 <= +1% after 20 events. D23a says ESPN-sourced events are ~1 h late by
   construction -> at the read, split by src (nba vs espn); only 'nba' events can be early.
7. TICKS / LATENCY: collector -> odds-data ticks/ (Pinnacle, Action Network US books, ESPN injuries 's=inj', Pinnacle props 'pinp' from Dec 21).
   ~Dec 28: latency map + decay (latency_map.py), gap_life.py, stale_follow.py rerun ONLY for 'line beats close %' by book (no new variants).
   D23a done (news_latency.py): do not rerun before ~3x the data (~Jan 15) and only with a faster news source: use odds-data inj_hist/ (official NBA report every 15 min, archived daily since Dec 24).
8. NFL wind (SoFi Stadium excluded Dec 27, his yes: fixed roof, ESPN lists it as outdoor) (real half bets): 2-1 (KC U36.5 lost, DK close 37.5, Pin 37; HOU-PHI U35.5 won, DK 35.5, Pin 35; GB-CHI U47.5 -105 won, DK 47.5, Pin 47.5). Each bet: DK price/close, Pinnacle close (archive lg NFL), forecast vs observed
   (led.wind_obs). Week 17 games Dec 25-28. After ~15 bets with CLV <= 0 -> propose -115 or better / 12+ mph. After ~3 weeks: forecast error by lead time.
9. PROPS: (a) daily PROP PRICE lines (US no-vig -3.7% n=88; Pinnacle -4.9% n=30). (b) Pre-registered: sharper prop judge = log loss of Pinnacle last pre-tip
   no-vig vs US median, >= 200 graded. (c) J8 re-test on games from Dec 21 (gap 10-35%, FP minus market >= +3 pts, by-game 90% CI > 0, n >= 400, ~Dec 30).
   (d) big 40-37 (-2.7u) vs small 40-50 (-14.7u), Dec 27 -> re-read at 100 each. Placed since Dec 21: 11-8, +2.2u (19 of 100 for the stake review). BET NOW vs WAIT first read ~Jan 1 (7/17 now).
   (e) GAP PAPER (gap_ledger.json): judge only ev >= 0.08; read at 100 graded (3 so far, 1-2). Two-book locks logged in `arbs` (1: 0.7%).
   (f) P26: points props 54-36 +13.5u, other stats 69-87 -26.0u, but points prices ~4% worse than the close -> re-read at 100 points props from Dec 26 on; propose only if price vs close >= 0.
10. nhl_goalie 3-9 (n=12): add Pinnacle true-close CLV from the archive (lg NHL) at n >= 15.
11. Caesars/BetRivers: re-read at n >= 150 verified each (POWER-ML lines). Y3 Pinnacle limit as anchor: re-read at ~50 AGREE picks with pin_limit.
12. Dec 28 cleanup: delete soccer-test workflow + script (keep ledger); halves test stays paused (cap 0).
13. SCOUTING LEADS: jaredpatchett/WCBB-Model (women's, keeps dated logs): read its log in the first Sunday sweep that can run. ncaawbb checked Dec 25: worse than the close, no edge -> don't redo. colbymechem05/The-Mech-Model: read in the first Sunday GitHub sweep that can run.
14. Queue: slope recheck at ~100 AGREE bets; higher min edge inside AGREE at >= 30 per bucket; FP news timing (needs prospective timestamps).

## Ideas parked
- NFL backtest of the college AGREE rule (~1,500-2,000 credits; user said not now). Wind-under teaser legs (no win-rate gain).
- Same-book derivative lag (DK/FD 1H slow to follow own full-game move): needs 1H ticks; kill-check = 48 h of 1H ticks, dead if 1H updates within one poll > 80%.
- Earlier morning scan (AGREE at a game's first snapshot best): scanner hours are his call. Wind alerts ~24 h early: revisit at ~10 live wind bets with CLV.
- NBL (Australia) totals: rule passed on bet365/Betr openers; paper only if his books' early NBL totals can be recorded (nbl_lines.json collector exists).
- BettingPros API: needs its own key; only worth it if he has a membership (log its probability next to p_market; log loss; paper only).
- Faster injury source (official NBA report / beat writers) self-timestamped vs Pinnacle ticks: the only way an injury-timing edge could exist (D23a).

## Ruled out (cumulative; details in EXPLORATION_LOG.md)
Dec 26: college referee crews (no evidence vs the close, crews not published hours ahead; not tested by us).
Dec 25: altitude home courts, men's (already in the spread; not tested by us). Dec 24: NFL prop Unders 3 h before kickoff (N1-N3).
Dec 23: ESPN injury feed as a timing signal (D23a: Pinnacle first 60/67, US books no slower on news moves).
Dec 22: BetRivers as edge book (D22c), power-vs-proportional as a pick filter (D22a), faster ticks = better CLV (D22b, n<30), S3 college AGREE replay (frozen vendor prices),
  L1 latency edge for phone alerts, S1/S2 FP projection prop rule, S4/S6/S7 prop variants, P-TYPE, NCAAW blind 15+ favorites (W1b).
Dec 21: FP projections on big-gap props (J1), DK/FD 2+ pt middles NCAAB (J3), US props vs Pinnacle props broad edge (J7/J7b), J8 (holdout).
Dec 20: stale-follow after Pinnacle moves at DK/FD (I1/I1b), Caesars-led moves (I3), Fanatics/Hard Rock slow-book lag (phantom prices).
Dec 19: Pinnacle limit as anchor quality (H3), real-data filters by time/ML/book/gap (R1), 'missing lines attempted later' (H2), Pinnacle vs US median anchor (H4).
Earlier: early-season totals, totals shaded up, college WDNC, West Coast NFL night, NBA refs, high NBA totals, NBA rest/travel, dynasty playoff dogs, NBA tanking,
popular NFL fades, CFB favs/home/TV overs/bowls, untelevised college games, Kalshi, WNBA, conf-tourney tired legs, tennis buzz, Shin devig, Benter blend, Elo blend,
steam fades, NFL favorite teaser legs, profit-boost parlays, NBA altitude overs, EPL draws/price buckets/outliers/openers, NCAAB long-layoff unders, NHL puck line vs ML,
NFL cold/wet calm unders, NFL heat unders, CFB static home dogs, NHL split-open unders, AGREE by Pinnacle's last move / slate size, dropping +150 MLs, NHL b2b overs,
NFL rematch unders, NCAAB neutral home ATS, NCAAB rematch unders, NBA national-TV unders, US-only consensus at the close, book-speed from 3-h snapshots (Y1/Y2),
AGREE lasting vs gone (Y4b), own score-model lines (O1-O5), derived 1H lines from full game (D1-D4), multi-book AGREE, fav spread -> ML carry-over.
Parked as too thin: NCAAW without Pinnacle (now W2/W1), teammate props after a late scratch (needs speed).

## Tools
- App release: python3 tests/app_test.py (must print FAILED []); scanner scenarios tests/scanner_mock.mjs. Other sessions edit index.html: pull + check git log first.
- Gemini: auto/gemini.mjs via probe (default gemini-3.8-flash; Pro = gemini-pro-latest). Other AIs: auto/ai_models.mjs (OpenRouter) failed Dec 23, 24, 25 -> skip until the 7th-run scouting review (~Dec 29).
  Probe args: prompt path relative to auto/. Repo is public: no keys, friend's picks or NBL spreadsheet in prompts.
- Open-Meteo historical-forecast/previous-runs work from the probe runner. ESPN scoreboards: one date per call; basketball linescores via site.api.espn.com.
- clv_recheck.py for picks before Dec 21; clv_power.py; gap_life.py; stale_follow.py; latency_map.py; who_moved.py; news_latency.py (D23a).
- WebSearch/WebFetch work in the session for public pages (fetch only URLs a search returned; otherwise use the probe).
- Multiple-testing tally: ~292 looks (Dec 26: 4, props by stat); see EXPLORATION_LOG.
- git push from the sandbox can lose a race with the bots: check `git status -sb` shows no 'ahead' BEFORE dispatching a probe.
- WebFetch in a scheduled run only opens links a search returned.
- WATCH LEDGER: NCAAB games Pinnacle never lists = ev_pass_ledger rows with pin_posted === false (~5 graded; need 100).
