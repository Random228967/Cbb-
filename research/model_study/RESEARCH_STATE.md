# Research state (handoff between daily runs)

Read this FIRST every run, then FINDINGS.md and EXPLORATION_LOG.md. Rewrite it at the END of every run so the next run picks up exactly
where this one stopped. Keep it under ~150 lines: current threads, not history (history goes in FINDINGS.md / EXPLORATION_LOG.md).

## Last updated
2026-12-22 daily run (Tuesday, 4:55 AM ET). Previous: Dec 21 night interactive session (S1-S9, X1/X2, boosts).
Dec 22: credit caps cut (4,356 left); fp-tab save bug fixed (3 runs lost); NFL wind fair-price fix; BetRivers ruled out on power/verified CLV; real-bet CLV ~0.

## CREDITS (read first): ALL PAID USE IS OFF (user, Dec 22: "No more credits for now")
- auto/notify.json odds_api = "off" (auto/odds_switch.mjs; ev_scan reads it live). DO NOT turn it on, and spend 0 research credits, until the USER says so. This overrides the
  40/day research allowance in the stored prompt. Never run one-off probe scripts that call the-odds-api.com: old ones do NOT read the switch.
- Effect: no live checks -> no scanner bet alerts; no prop prices -> no BET NOW props, halves, alt-line, injury or gap-test rows. Still on (free): scanner logging + grading,
  Pinnacle archive, tick collector, boost board, NFL wind and NHL goalie alerts (DraftKings price via ESPN).
- MEN'S TOTALS ARE BACK (user, Dec 22: "continue giving men's college total picks"): notify.json agree_alerts = "totals", free_totals = "on". With credits off they alert from the free feed at FanDuel/DraftKings
  (verified:false; past paid checks: FD offered 25/34, DK 4/8). Each run: report record, CLV and how many he ticks 'wasn't there', separately for verified:false. Moneylines stay paused, spreads paper. This replaces the 25-alert pause for totals:
  ignore the 'RULE TRIGGERED' print unless he asks. If unverified totals reach n >= 30 with CLV < 0, tell him and propose pausing.
- FREE FanDuel check while credits are off: ev_scan reads OddsPapi (free, 250 requests/month, resets on the 1st, 56 used Dec 22; max 8/day) for the current line + game page. Its slip links are state 734 (working ones were 42) -> asked
  the user to test one; if it fills the slip, use q[1] as the link.
- ODDS_API_KEY must stay set as a secret: it also decrypts the app push keys (push_lib.mjs).
- RESET = 1st OF EVERY MONTH (Odds API FAQ; the Dec 12-13 jump was a plan upgrade, not a reset). 4,342 left Dec 22 = ~150/day to Jan 1 with the 3,000 floor, ~480/day without it. Every older '~Jan 13' note is WRONG. Caps already cut Dec 22: deriv 0, fp_timing 0, soccer 0, inj 9, alt 2, closes 10.
- P-CREDITS is moot while the switch is off; ask again (props paper-only or not) when he turns it on.

## Quick start each run
- `python3 research/model_study/results_breakdown.py` (step 5b: every group n/win/units/true-close CLV ±90% + 9-filter time holdout).
- `python3 research/model_study/daily_status.py` (repo root; needs /tmp/od for the true-close CLV lines) = record, ROI ±90% CI, CLV vs Pinnacle close, stuck picks, credits, for every ledger.
  Note: ledger `pnl` is per 1u staked; the script multiplies by stake_u. Shadow-ledger CLV includes prices never verified at the book
  (Dec 14: pin-led 10 of 12 checked were not offered) -> trust CLV only on alerted/verified picks.
- Data: `git worktree add -f /tmp/od origin/odds-data`. Hist dataset: `python3 research/model_study/hb.py` -> /tmp/model/hist_cands.pkl (~40 s).
- Probe workflow: commit auto/<script>, dispatch probe.yml (inputs script, args), read logs via `gh api .../runs/<id>/logs` (zip). Delete after.

## Fixed Dec 18 (details in FINDINGS.md) + known open items
- audit_ledgers.py re-grades every graded pick: run each run (Dec 19: 0 errors; 3 test-book rows at live-checked price by design).
- KNOWN, NOT YET FIXED: ledgers + git history grow forever (archive graded picks > 30 days, skip unchanged PUTs); Kelly day-cap
  undercount (matters after 300 graded bets); out-of-band ledger edits can be overwritten by job saves (use an overrides file);
  'REVIEW' status shows as a plain tag; older one-off workflows still use the old push loop.
## Props rule (user, Dec 18)
- fp_tab labels bet-test NBA props: BET NOW (no injury question on either team, ESPN injuries + new absences after the projection) /
  WAIT (no button; re-checked by the 5:40 PM ET scan, then BET NOW + alert if the player himself is clear) / out. Alert on each new
  BET NOW. Closing lines now recorded on prop picks (close_* fields; close passes 6:35 + 9:35 PM ET, cap 16). props_test paused (cap 0)
  to fund it. Next: after ~2 weeks compare BET NOW-morning vs WAIT-then-bet results and CLV (fp_ledger close fields + fp_timing).

## Live and real-money (Dec 21)
- Real scanner bets 23-13 +7.6u (Dec 22), true-close CLV -0.2% [-2.0,+1.5] (n=33, clv_power.py) = no measurable edge. AGREE alerts PAUSED (25-alert rule, Dec 21).
- SETTINGS CHANGED Dec 20 with his yes: notify.json college_spreads="paper" (NCAAB spreads logged, never bet); AGREE_PIN 2.0 -> 2.5%. Evidence so
  far: ev-ledger spreads CLV +0.2% (n=45) vs totals +2.2% (n=57); pin edge 2.0-2.5% group n=12, too few. Re-read both at n >= 30 each.
- real_bets.json = his book exports (dollars; he stakes $15-45). Dec 19 export incomplete (4 bets vs 15 app ticks) -> ask him for the Dec 19 history.
- Bets ticked after tip-off are excluded from the real record (daily_status late()).
- FANATICS: availability 1/49 (Dec 20 read). Re-read at 10 real Fanatics attempts.
- Credits: see CREDITS above.

## Standing permission (user, Dec 15)
- "Just fix it on your own going forward": clear bugs, INCLUDING pricing-math bugs in the live scanner, are fixed directly (back with
  data, verify with ev-scan-now, log + report). New strategies/thresholds/markets/stakes/hours still need his yes.

## APPROVED RULES (user)
- 25-ALERT RULE (approved Dec 18): daily_status prints '25-ALERT RULE: n/25 ... true-close CLV'. When n >= 25 and CLV < 0, set
  auto/notify.json "agree_alerts": "paused" (stops AGREE alerts only; picks still logged + graded; scanner reads it each pass), commit,
  and tell the user in the summary. Stakes stay full size meanwhile (user did not pick the ½u option). Dec 18: 6/25 at -6.2%.

- PROPS (user, Dec 21, answering P3): "Leave them as is except make sure to check against the pinnacle lines going forward." -> NBA props stay live
  at the same rules and stakes. DO NOT re-propose pausing without materially new data. Built the same day: auto/pin_props.mjs; fp_tab adds
  r.pin {line, over, under, fair, ev, lim, at} to every NBA/NFL prop row (information only, never blocks), saves it on logged picks (pin / pin_first),
  records pin_close in MODE=close; app v10.17.5 shows it on each card; the push says how many are > 7% worse than Pinnacle.
  COVERAGE is thin (Dec 21 8 AM: points only, 23 props, 1 of 10 bet props). Report coverage daily.
  Each run: report daily_status 'fp pin price' and 'PROP PRICE vs close, Pinnacle' lines. At n >= 30 per group compare them; a filter needs his yes.
  P3 evidence for reference: 108 graded won 50.9% vs market 51.5%; placed price vs no-vig US close -3.7% ±1.4 (n=36); J8 hint at 10-35% gaps.

## Line-gap guard (Dec 18, user: "do what you think is best")
- Live guard stays at 2.0 pts (auto/ev_scan.mjs MAX_GAP). No live change made.
- LINE-GAP BAND lines print in daily_status each run; revisit when every band has n>=30. Dec 19: the Dec 10 backtest can't be
  rechecked (zero-band trim leaves 6-9 AGREE bets per band). Missouri State +31.5 (FD, only book at 31.5) = classic gap pick.

## NEW Dec 21 night (user-approved)
- UNIT = $30 (user, Dec 21; REPLACES $20 in the stored prompt). App default/migration + fp_tab stake. Half bet = $15.
- N1 PROP PRICE GATE live: fp_tab PRICE_GATE -2% vs US no-vig median (p_market); else WAIT with the reason. On history 8 of 138 logged props would pass
  (~1 a day). Track 'now' rows after Dec 22 separately; read at n >= 30.
- N2 INJURY-SPEED PAPER TEST: auto/inj_test.mjs + inj-test.yml -> inj_ledger.json (<= 9 credits/day since Dec 22). Rules + kill rule pre-registered in the file header
  (R3 primary, dead if mean ev15 <= +1% after 20 events). Each run: count events by source (espn/nba), ev15 by event, still_there %.
- N3 ODDSPAPI kill-check: auto/oddspapi.mjs (probe). ODDSPAPI_KEY is now set (seen in probe env Dec 22). 250 requests/month.
- N4 retired college engine removed from index.html (v10.20.0, 4,051 -> 1,971 lines) + cbb-auto.yml, refresh-ratings.yml, run.mjs, refresh_ratings.mjs.
  ledger.json stays on GitHub (archive, no longer read by the app). Undo: git show of the commit before "v10.20.0".

## PENDING PROPOSALS (need the user's yes)
- N1-N4 APPROVED Dec 21 night ("Do all 4. Full bet is $30"), all built (see NEW Dec 21 night).
- P-CREDITS (Dec 22, needs his yes): make NBA props paper-only to stay above 3,000 credits to the reset (see CREDITS). Same as the Dec 21 11 PM proposal, now backed by S2.
- S1/S2 DONE (season prop backtest): projection rule = no edge (S1 n=1,039 value vs close -3.2%; S2 not a pass). ODDSPAPI_KEY now set (probe env shows it).
- GAP PAPER TEST live from Dec 22 (auto/gap_test.mjs -> gap_ledger.json, inside fp_tab scans, 0 extra credits, never alerts): logs every 5%+ off-market prop; judge ONLY ev >= 0.08 (S8). Read at 100
  graded; last_there / last_ev show whether the price was still up at the next look. S2, S4-S7 are closed (FINDINGS Dec 22 overnight).
- S3 college AGREE replay: reading rule = read ONCE at 6:15 AM ET Dec 22 or when the job ends (cbb_replay_score.py on /tmp/sp/papi_cbb). NOT read by the Dec 22 4:55 run
  (finished before 6:15). Next run: check FINDINGS for the read; if absent, read it once per the rule and log.
- POWER NO-VIG (pending since Dec 21 night): D22a says it changes reported dog EV/CLV (~2 pts) but not which picks are better. Still proposed as a measurement fix before AGREE resumes.
- Dec 22 step 5b: NO strategy change proposed (no group n >= 30 beats the current rule on holdout CLV). Advice: attempt bets within ~5 min (fill 12/12 vs 25/34 later).

## Open threads (pick up here)
0000a. W2 OUR WOMEN'S MODEL, PAPER TEST LIVE Dec 22 (user asked for it): auto/ncaaw_model.py + ncaaw-model.yml (every 30 min, free) -> ncaaw_model.json. Passed its backtest at the OPEN (57.6%, n=585), worth ~0 at 1.5-2
    pts worse. Decided by the 7:30 AM line. Each run: report record, share of lines unchanged from open at 7:30, average move. Pre-registered read in the file header (stop at 50 if move <= 0; read at 100). Code research/ncaaw/.
    Do not tell him to bet model-only picks before that read. Friend's picks: he bets first, before 8 AM; user pastes them in chat, never publish them before tip.
    Dec 22 additions: FanDuel (Action Network), missing regulars (box minutes), local/student news (auto/ncaaw_news.py -> ncaaw_sources.json), app tab "Women" (first tab, ncaaw_today.json). EACH MORNING: for paper picks and games
    with a missing regular, WebSearch the player and write a one-line sourced note to ncaaw_notes.json {game id: text}. Later test: do picks with our side short-handed do worse (record.short vs record.full)?
0000. TOP LEAD, W1 WOMEN'S COLLEGE SPREADS (Dec 22): user's own NCAAW picks beat the close 34-0-6, +2.9 pts (n=40, 28-12). Blind 15+ favorites at the open failed the every-season bar. SOURCE (user, Dec 22): the picks come from a friend's own model, not the user or the app. NEXT: log every pick with time received, number then, number bet; keep skipped ones too;
    paper test (free, needs his OK): log DraftKings NCAAW opens and moves, big favorites of ranked teams, bet number = open and +1h/+3h, judge on the close, n >= 100. FINDINGS Dec 22 real-money section.
000. RANKED NBA EXPERTS (user idea, Dec 22) - DONE, see E1/E3/E4 in EXPLORATION_LOG. FantasyPros has no per-expert NBA projections (in-house numbers; ranked 20th of 21 by DailyOverlay 2025-26).
    No tracked NBA source found that is shown to beat prop lines. NFL version: user said NO ("No nfl"), do not run. Only open step: if he gets RotoGrinders (or other) PAST stat projections, score them
    against our saved lines with the E4 method (free).
00. L1b (pre-registered Dec 22): evening (17+ ET) AGREE-size gaps still up at 5 min, episodes from Dec 22 on, power no-vig MLs; read at n >= 30 (~Jan 2-5) with gap_life.py
    (+ the L1 snippet in EXPLORATION_LOG). L1 itself: no latency edge for phone alerts (bettable gaps +0.4% [-1.0,+1.8] n=61).
0b. ALT-LINE PAPER TEST: auto/alt_test.mjs + alt-test.yml -> alt_ledger.json (<= 6 credits/day). Dec 15 repairs: skips FanDuel/
   Fanatics NCAAB (Odds API has no alt markets there; DK only), polls ev_ledger every 3 min in long windows (was fetched 45-80 min
   late), logs lag_min. KILL RULE (pre-registered): after 20 picks WITH lag_min <= 10 and main-rung edge >= 2% at fetch, median
   +1.5..+4.5 rung edge < 1% -> dead. Next: confirm a scheduled window ran today (gh runs of alt-test.yml) and new rows have lag_min.
   The first 3 rows (lag 44-82 min / empty FD ladders) don't count.
1a0. EXECUTION THREAD (top priority): each run, print daily_status true-close CLV for verified AGREE alerts; at 25 apply the rule. Run
   research/model_study/who_moved.py: for alerts from Dec 18 on it reports 'book moved last' vs 'pinnacle moved last' (US-book line
   timeline from Action Network ticks). Pre-registered: if 'book moved last' alerts have CLV < 0 and 'pinnacle moved last' > 0 at >= 15
   each -> propose an alert-time filter. Dec 19: 1 vs 6 -> wait. Also check real-bet MISSING timelines in ticks (Dec 19: FD moved
   8/9/15 min after the alert on 3 of 4 misses). Dec 20: 2 vs 11; Dec 22: 8 vs 19 (CLV +0.1% vs -0.4%) -> wait.
1a-. Dec 20: latency_map.py rerun (Dec 14-19) + stale_follow.py (I1/I3, FAIL). Lag exists but does not pay at -110. Rerun
   stale_follow.py ~Dec 28 with 2x data ONLY for the price-insensitive question 'line beats close %' by book; no new variants.
1a. TICK COLLECTOR (test-only, 0 credits) -> odds-data ticks/. Dec 18: SBR basketball/hockey empty since Dec 16 -> now also records Action
   Network every pass (ticks keep s='sbr', gid 'an<id>', no Fanatics); starts 6:45 AM ET; injuries only on change. US-book data for
   basketball exists Dec 14-15 (SBR) and from Dec 18 (AN). Dec 19 first look (5 days): US books follow a Pinnacle move within 60 min
   only 15-25%; 55-70% never (NCAAB). gap_life n=30: median 11 min. Full latency map + decay on ~Dec 28. Dec 15: also logs ESPN injury changes (s='inj', g=team, b=player,
   k=league, v=[status,date,comment], every 3rd pass) and tomorrow's SBR board after 5 PM ET. On ~Dec 21: latency_map.py. On ~Dec 28:
   gap_life.py (AGREE gap lifetime by book; Dec 15 first look: 5 gaps, median 3 min) and a first injury -> Pinnacle/US move timing
   study (define before looking: move = Pinnacle spread/total change >= 0.5 within 60 min after an NBA status change to Out/Doubtful
   for a player with >= 20 min/game; compare with matched no-news windows). SBR boards flicker (Fanatics toggles) -> merge re-opens.
1. EPL soccer tripwire: RETIRED EARLY Dec 22 (cap 0, credit budget; 3 picks 0-3). Delete workflow + script on Dec 28 cleanup; keep ledger. Old text: auto/soccer_test.mjs (new Dec 14): auto/soccer_test.mjs + .github/workflows/soccer-test.yml -> soccer_ledger.json. Scans 10:40 AM and
   7:40 PM ET (1 credit each, cap 3/day); 2 picks logged Dec 19 (Liverpool-Spurs draw Fanatics +300, Man U DK +650), grades 4:40 AM ET (ESPN scores + Pinnacle close from our odds-data archive -> pin_clv_ev).
   Logs DK/FD/Fanatics prices >= 2% over Pinnacle no-vig (tag agree = also >= 1% over other US books). First scan: 21 events, 0 logged.
   The idea FAILED its kill-check the same day (same-moment snapshots: 0 of 450 prices >= 2% over Pinnacle), so this is only a cheap
   tripwire for posting-moment openers. Retire it (delete workflow + script, keep ledger) on Dec 28 if < 5 picks logged. Grader verified
   offline with a mocked fetch (WIN/pnl/pin_clv_ev correct).
2. NFL wind: bet #1 (Dec 21 KC U36.5 -106) LOSS, DK close 37.5, Pinnacle 37 at bet and close (~-3% at bet). Dec 22 fix: pin_under_fair now at DK's line.
   Each wind bet: record DK price/close, Pinnacle close (archive lg NFL), forecast vs observed (wind_obs). Dec 20 added led.wind_obs in live_tests.mjs (every checked outdoor game: forecasts per scan + DK total; grade adds
   observed wind via Open-Meteo past_days, final total, DK close). Verified offline with a mocked fetch. Next: after ~3 NFL weeks,
   forecast-vs-observed error by lead time + total move vs forecast. Pinnacle close: join from odds-data pinnacle/ (lg NFL).
   NFL wind real bets (and queue f): archived-forecast backtest passes overall (63%, n=216) but 2024-26 ~54-55% at close vs 55.6% break-even at -125.
   For every live wind bet record DK price, DK close, Pinnacle close and actual wind (CLV is the early judge). If live CLV <= 0 after ~15
   bets, propose tightening to -115 or better / 12+ mph. Data: research/data/nfl_wind_forecasts_2022_26.jsonl, script t_wind_fc.py.
3. Halves/team totals test: PAUSED Dec 22 (cap 0, credits). 19 graded (10-9). Resume after the Jan 13 reset if credits allow.
4. PROPS (top thread after 1a0): (a) read PROP PRICE lines in daily_status daily, incl. the new Pinnacle close (ticks 'pinp' from Dec 21);
   (b) PRE-REGISTERED: who is the sharper prop judge? log loss of Pinnacle's last pre-tip no-vig vs US median at the same line, >= 200 props graded from
   ESPN; until then treat both as judges; (c) J8 done Dec 21 (675 props from fp_today.json git history, FAIL on holdout). PRE-REGISTERED re-test on games from Dec 21 on: gap 10-35%,
   FP side minus market >= +3 pts, by-game 90% interval above 0, n >= 400 (~Dec 30). Run fp_all_players.py extract + ESPN box dump ('BOX' lines,
   see log for format [date,team,name,PTS,REB,AST,3PT,MIN]) and filter commence_time >= 2026-12-21T12.
   FantasyPros NBA: 61-56 (n=117); big line 22-14 +4.15u (n=36), small 22-22 (n=44); your placed props 29-24 +3.35u (n=53). Haliburton/
   Sengun auto-VOID confirmed. Prop closes: 25 rows have close_line; line moved our way 4, against 1, same 20 -> too few. Re-read big
   vs small at 50 each. BET NOW vs WAIT: 6 rows -> first read ~Jan 1.
5. Pin-led ledger: CLV +5% but mostly phantom feed prices (live checks). Parked; revisit only with live-verified CLV (user approval).
6. nhl_goalie live test: 3-4 (n=7), logs DK close_price + clv_ev (vs DK close) but no Pinnacle close; starter_src 'espn/espn'.
   Next: add Pinnacle true-close CLV from the archive (lg NHL) when n >= 15.
7. Caesars/BetRivers: Dec 22 D22c FAIL for BetRivers (verified + power no-vig: holdout +0.5% [-1.1,+2.0] n=45; Caesars +0.1% n=72). Keep logging (0 extra credits);
   re-read only at n >= 150 verified each with POWER-ML CLV lines in daily_status.
7b. Y3 Pinnacle limit as anchor quality: re-read when ~50 AGREE/ev picks carry pin_limit (logging added Dec 14).
8. Queue still open: (c) slope recheck once ~100 AGREE bets; (d) FP news timing (needs prospective timestamps: FP news `created` vs our
   Pinnacle archive open->close; nothing historical to test) and NBA projection staleness; (g) higher min edge inside AGREE once
   >= 30 AGREE bets per bucket.

## Ideas parked
- NFL backtest of the college AGREE rule (~1,500-2,000 credits; user said not now).
- Wind-under teaser legs (+6): 76-79% per leg, no win-rate gain; could be a tag in nfl_teaser later.
- Gemini Pro Dec 20 idea: same-book derivative lag (DK/FD 1H line slow to follow its own full-game move). Needs 1H ticks (collector
  has none). Kill-check: log DK/FD 1H next to full-game in ticks for 48 h; if 1H updates within one poll > 80% -> dead.
- Earlier morning scan: AGREE bets at a game's first snapshot (9 AM) are by far the best (+31%/+48% train/holdout); whether 6-7 AM is
  even better can't be tested from 4-snapshot history. Scanner hours are the user's call.
- Wind alerts ~24 h early (bet before totals drop 1.65 pts): day-ahead forecasts as accurate, but 2024-26 at-close rates sit near break-even;
  both AIs said wait. Revisit once ~10 live wind bets have CLV.


## Ruled out (cumulative; skip unless new evidence; details in EXPLORATION_LOG.md)
Dec 22: BetRivers as an edge book (D22c), power-vs-proportional as a pick filter (D22a), faster ticks = better CLV (D22b, n<30).
Dec 21: FP projections as extra info on big-gap props (J1), DK/FD 2+ pt middles NCAAB (J3), US props vs Pinnacle props as a broad edge (J7/J7b).
Parked: NCAAW (no Pinnacle; AN odds on ~1/3 of games), teammate props after a late scratch (needs speed).
Dec 20: stale-follow after a sustained Pinnacle move at DK/FD (I1, -1.2%, holdout -3.5%), same with a 2nd US book moved (I1b, -2.2%),
Caesars-led moves (I3, -2.8%), Fanatics/Hard Rock 'slow book' lag (phantom prices: 1/49 Fanatics really offered).
Dec 19: Pinnacle limit as anchor quality (H3), real-data filters by time of day / ML-only / book / gap < 2 (R1, too small + flipped),
"missing lines were attempted later" (H2: it is fast book moves, not later attempts), Pinnacle as better anchor than US median in
NCAAB disagreements (H4: US median better on holdout).
Early-season totals, totals-shaded-up, college WDNC, West Coast NFL night, NBA refs, high NBA totals, NBA rest/travel, dynasty playoff dogs,
NBA tanking, popular NFL fades, CFB favs/home/TV overs/bowls, untelevised college games, Kalshi, WNBA, conf-tourney tired legs, tennis buzz,
Shin devig, Benter blend, Elo blend, steam fades, NFL favorite teaser legs, profit-boost parlays. Dec 14: NBA altitude overs, EPL draws,
EPL price buckets, EPL outliers at the close, NCAAB long-layoff unders, NHL puck line vs ML, NFL cold/wet calm unders, NFL heat unders,
CFB static-line home dogs, NHL split-opening-total unders, AGREE by Pinnacle's last move, AGREE by slate size, dropping +150 MLs,
NHL back-to-back overs, NFL rematch unders/first-game losers, NCAAB neutral-site home ATS, NCAAB rematch unders, NBA national-TV unders,
US-only consensus at the close (any league), EPL FanDuel/Fanatics openers (failed same-moment kill-check).
Dec 14 (2nd run): book-speed ranking from 3-h snapshots (Y1, unstable), "stale book after Pinnacle move" vs static (Y2, same CLV),
AGREE "lasting vs gone" CLV split (Y4b).
Dec 14 (3rd): own score-model lines vs Pinnacle/DK/close and as an AGREE filter (O1-O3), opener + model (O4), US-outlier opener + model
(O5, killed by same-moment K5), derived NCAAB/NBA 1H spreads and totals from the full-game line (D1-D4).

Dec 15: multi-book AGREE (too rare), favorite-spread -> ML carry-over (too few cases). Bug (not an edge): constant-slope translation across 0.

## Tools
- BEFORE ANY APP RELEASE: python3 tests/app_test.py (43 checks, needs Playwright; must print FAILED []). Scanner scenarios: tests/scanner_mock.mjs.
  Other sessions also edit index.html: git pull and read `git log -- index.html` right before editing and before pushing.
- Prefer clv_recheck.py over pin_clv_ev for picks before Dec 21 (frozen closes after feed switches / late games, fixed Dec 21).
- Gemini: auto/gemini.mjs via probe (default gemini-3.8-flash). Pro model id = gemini-pro-latest (gemini-3.8-pro does not exist; args=list shows ids). Good critic (caught opener-timing leakage).
- Other AIs: auto/ai_models.mjs via probe, OpenRouter free (`all` = up to 4 labs). Dec 14: nemotron-3-ultra and meta/muse-ember answered
  (muse flagged a duplicate-row issue worth checking: real in the raw file, no effect on bets); gemma-4 rate-limited; recursive/flint hung
  once -> added a 150 s per-model timeout. A full `all` run takes 5-8 min.
- Open-Meteo historical-forecast + previous-runs APIs work from the probe runner (chunk per city-season; 45 s timeouts).
- ESPN soccer scoreboard: one call per date (`dates=YYYYMMDD&limit=50`); ranges return HTTP 400.
- ESPN basketball scoreboard gives half/quarter linescores: site.api.espn.com/apis/site/v2/sports/basketball/<mens-college-basketball|nba>/
  scoreboard?dates=YYYYMMDD&limit=500(&groups=50 for D1). SBR serves 1st-half boards: /betting-odds/<sport>/<pointspread|totals|money-line>/1st-half/?date=.
- Odds API event odds: alternate_spreads/alternate_totals cost 1 credit per market per event (Pinnacle offers a short alt ladder too).
- research/strategy_tests/t_zero_cross.py / t_zero_calib.py: empirical spread translation (no-tie effect); /tmp/zc.pkl = SBR open/close + margins.
- research/model_study/gap_life.py: AGREE gap lifetime from ticks (merges SBR flicker).
- hb.py now applies the zero-band trim by default (TRIM=0 for the old dataset); 8,678 rows, ~40 s.
- Probe args: prompt file path is relative to auto/ (args="prompt_x.txt ...", not "auto/prompt_x.txt").
- Running multiple-testing tally: ~222 looks (Dec 22: 7), 0 new bettable edges since the AGREE rule.
- clv_power.py: true-close CLV with power no-vig for MLs (use this, not proportional, for any moneyline/underdog CLV claim).
- research/model_study/stale_follow.py: I1/I3 on ticks (EV vs Pinnacle close, 3%/pt spreads, 2.2%/pt totals).
- day1221.py (props/spreads/real-bet checks), middles.py, pin_props_moment.py. Books' own prop slope is ~0.6x the normal model per point.
- ai_models.mjs: 'all n=8' tries more labs (top 4 were 429/400 on Dec 20).
- WebSearch/WebFetch work directly in the session (no probe needed) for reading public pages.

WATCH LEDGER (Dec 21, user yes): college games Pinnacle never lists = ev_pass_ledger.json rows with pin_posted === false (NCAAB). CORRECTED the same
night: the first read (31-42, -19.5%) used pin_ev null, and 69 of those 78 rows were games Pinnacle posted later. True count: ~5 graded.
25-ALERT RULE TRIGGERED Dec 21 (25/25, true-close CLV -0.8%): notify.json agree_alerts = paused. Restart only with the user's yes.

BETTINGPROS API (user asked Dec 21, 11:40 PM): GET api.bettingpros.com/v3/props, x-api-key; lines + projections, probability, EV, bet rating. Free/Plus 100 req/day, Elite 1,000;
free tier hides the picks. Our FantasyPros key gets 403 on all 6 calls tried, so it needs its own BettingPros key. No published track record. Low priority: S1 showed projections add ~nothing
to the market price; only worth it if he already has a membership (then log its probability next to p_market and test log loss, paper only).
AI ROLL CALL Dec 21 11:20 PM: Gemini 3.8 Flash OK; OpenRouter free: Nemotron 3 Ultra, Recursive Flint, Liquid LFM (tiny) answered; Gemma 4, GLM 5.3, Intellect 4 rate-limited; ScaleDown is tool-only.
