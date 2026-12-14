# Research state (handoff between daily runs)

Read this FIRST every run, then FINDINGS.md and EXPLORATION_LOG.md. Rewrite it at the END of every run so the next run picks up exactly
where this one stopped. Keep it under ~150 lines: current threads, not history (history goes in FINDINGS.md / EXPLORATION_LOG.md).

## Last updated
2026-12-14, third session 12:50-2:20 PM ET (user-requested free exploration, prompt in EXPLORE_PROMPT.md; 10 credits -> today's
research total 40 of 40). Earlier: 04:55-06:25 ET and 10:50-12:20 ET. Read LINEMAKING.md too (how lines are made + our measurements).

## Quick start each run
- `python3 research/model_study/daily_status.py` (repo root) = record, ROI ±90% CI, CLV vs Pinnacle close, stuck picks, credits, for every ledger.
  Note: ledger `pnl` is per 1u staked; the script multiplies by stake_u. Shadow-ledger CLV includes prices never verified at the book
  (Dec 14: pin-led 10 of 12 checked were not offered) -> trust CLV only on alerted/verified picks.
- Data: `git worktree add -f /tmp/od origin/odds-data` (espn2, sbr2, oddsapi_hist, pinnacle archive). Hist dataset: `python3 research/model_study/hb.py`
  -> /tmp/model/hist_cands.pkl (~3 min; needs the worktree). research/strategy_tests/load.py reads /tmp/od.
- Probe workflow: commit auto/<script>, dispatch probe.yml (inputs script, args), read logs via `gh api .../runs/<id>/logs` (zip). Delete after.

## Live and real-money (Dec 14 morning)
- Real bets (excl. "line wasn't there"): 3-3, +0.15u (stake-weighted), CLV vs Pinnacle close +3.5% (n=6). Both "missing" bets were Fanatics
  picks sent before the Dec 13 Fanatics live-check fix; none since.
- NFL wind real ½u bets: none yet (MNF Dec 14 is the next chance). nfl_teaser: 1 leg open. nhl_goalie: none logged yet.
- Credits: 10,620 left (Dec 14 04:35Z). Quota (free /v4/sports headers, Dec 14): plan 20,000, used 9,411
  (~8,800 = the Dec 12-13 history pull right after the reset), 10,589 left -> ~260/day to ~Jan 13 above the 3,000 floor. Dec 13 ET used ~573
  (paper tests before caps). Today's research: 30 (EPL snapshots) + 1 (soccer scan). Check day by day: if total > 260/day, lower paper-test caps (never the scanner).

## Ledger snapshot (Dec 14 morning)
- ev (AGREE-tagged) 4-3 CLV +5.5%; ev shadow 15-19 CLV +2.4%; pin-led 29-29 (-4%) CLV +5.6% (mostly unexecutable, see 5); pass 33-32 CLV -0.6%
  (sanity: low estimated edge -> ~0 CLV); testbooks BetRivers 5-3 CLV +2.3%, Caesars 2-5 CLV +1.2%; halves 1-0; props 3-1 (5 open);
  FantasyPros NBA big-line 5-0, small-line 3-6, NFL 0-2.

## Scanner logging added Dec 14 (user approved; logging only, alerts unchanged)
- Every ev / pass / test-books pick now stores pin_limit (Pinnacle's max stake for that market when logged; pin-led picks already had pin.limit).
- Availability sample: up to 8 new shadow picks per run (pin-led first) are checked at the book; fields avail (true = line offered at the logged
  price or better), avail_price, avail_at, avail_note. Reuses the 8-min live-check cache for free, else at most SAMPLE_CAP=6 credits/day
  (counter link_calls['s'+day] in ev_ledger.json). daily_status.py prints the results. Use these to judge pin-led and shadow CLV honestly,
  and to start the book latency map. (Verified Dec 14 16:13 UTC: a 'scan now' pass on the new code ran cleanly, no errors; 'pinnacle: feed FAILED' shows the status fix. No 'availability sample' line yet because there were 0 new shadow picks (Pinnacle down). Scheduled windows run the commit they were triggered on, so the 12:28 window and the queued 14:31 one use pre-logging code; next run: confirm an 'availability sample:' line in an ev-scan log and avail fields in ev ledgers.)

## Open threads (pick up here)
0. PINNACLE OUTAGE Dec 14 ~7:10 AM-12:25 PM ET (503 "maintenance"); back by 12:25 PM ET. The pin ledger's `pinnacle` field now reports
   ok:false on failure. Still-open proposal (needs the user's yes): suppress ½u "small" alerts while the Pinnacle feed fails.
0b. ALT-LINE PAPER TEST (new Dec 14, 3rd session): auto/alt_test.mjs + alt-test.yml -> alt_ledger.json (<= 6 credits/day). On each AGREE
   spread/total pick (NCAAB/NBA) logs the book's bought alt ladder + Pinnacle's own ladder (pin_ev = model-free edge at the same line).
   daily_status.py prints medians + rung records. KILL RULE (pre-registered): after 20 picks, median +1.5..+4.5 rung edge < 1% while main
   edge >= 2% -> dead. If alive at 20 picks: report EV cost vs win-rate gain to the user (his "win more often" lever). Check its first runs
   logged rows (schedule may start late; dispatch with mode=scan to test).
1a. TICK COLLECTOR (new Dec 14, test-only, 0 credits): auto/tick_collect.mjs + tick-collect.yml -> odds-data ticks/YYYY/MM/DD/*.jsonl.gz
   (8 US books via SBR + Pinnacle lines/limits, every 3 min, 9 AM-11:45 PM ET, NCAAB/NBA/NHL/NFL). Check it ran each day (git log
   origin/odds-data -- ticks). On ~Dec 21 run `python3 research/model_study/latency_map.py /tmp/od` for the first latency map
   (book x market x hour; median minutes to follow, share led by the book). Caveat: SBR lag is inside every latency; calibrate against
   the scanner's availability sample (avail_at) where both exist. Then: how long do AGREE-size gaps stay open per book.
   Since Dec 14 3rd session it also records pregame 1H spreads/totals (NCAAB/NBA) as k=s1/t1. Red-team asks for the map: who moves FIRST
   at Pinnacle's true open (limit $500 tier) vs the first US opener; do US books lag more right after Pinnacle raises a limit tier?
1. EPL soccer paper test / tripwire (new Dec 14): auto/soccer_test.mjs + .github/workflows/soccer-test.yml -> soccer_ledger.json. Scans 10:40 AM and
   7:40 PM ET (1 credit each, cap 3/day), grades 4:40 AM ET (ESPN scores + Pinnacle close from our odds-data archive -> pin_clv_ev).
   Logs DK/FD/Fanatics prices >= 2% over Pinnacle no-vig (tag agree = also >= 1% over other US books). First scan: 21 events, 0 logged.
   The idea FAILED its kill-check the same day (same-moment snapshots: 0 of 450 prices >= 2% over Pinnacle), so this is only a cheap
   tripwire for posting-moment openers. Retire it (delete workflow + script, keep ledger) on Dec 28 if < 5 picks logged. Grader verified
   offline with a mocked fetch (WIN/pnl/pin_clv_ev correct).
2. NFL wind real bets (and queue f): archived-forecast backtest passes overall (63%, n=216) but 2024-26 ~54-55% at close vs 55.6% break-even at -125.
   For every live wind bet record DK price, DK close, Pinnacle close and actual wind (CLV is the early judge). If live CLV <= 0 after ~15
   bets, propose tightening to -115 or better / 12+ mph. Data: research/data/nfl_wind_forecasts_2022_26.jsonl, script t_wind_fc.py.
3. Halves/team totals test (rewritten Dec 13): 1 graded. First read at ~50 graded.
4. FantasyPros NBA big vs small line: 5-0 vs 3-6 (n=14). Re-read at 50 and 100. NFL 0-2.
5. Pin-led ledger: CLV looks strong (+5% vs Pinnacle and US closes, n=51) BUT of pin-led picks the scanner live-checked, only 2 were
   really at the book and 10 were 'does not offer' -> mostly phantom/stale feed prices. Proposal plan CANCELLED Dec 14. Only revisit with
   CLV on live-verified picks (would need a scanner change = user approval).
6. nhl_goalie live test: added DailyFaceoff confirmed starters Dec 14 (ESPN confirmed both starters in 1 of 3 games). Check it now logs
   picks (expect ~1/day) and starter_src values; grade vs DK close and Pinnacle.
7. Caesars/BetRivers (queue e): lean BetRivers (backtest +13.9% n=110 vs +4.6% n=101; live 5-3 vs 2-5); not significant. Re-read at 30 live each.
   If BetRivers is opened, the 10u/day cap would bind ~1 day in 7 (backtest) -> revisit the cap then.
7b. Y3 Pinnacle limit as anchor quality: re-read when ~50 AGREE/ev picks carry pin_limit (logging added Dec 14).
8. Queue still open: (c) slope recheck once ~100 AGREE bets; (d) FP news timing (needs prospective timestamps: FP news `created` vs our
   Pinnacle archive open->close; nothing historical to test) and NBA projection staleness; (g) higher min edge inside AGREE once
   >= 30 AGREE bets per bucket.

## Own-line program (Dec 14, 3rd session) — status
- Score-only ratings (research/ownline/ratings.py) add NOTHING on top of Pinnacle + US consensus (O1-O5, K5). Don't rebuild unless with
  information the market lacks (minutes/injury news timing) and test as a residual vs Pinnacle no-vig.
- Pinnacle dissection (pin_dissect.py): in NCAAB Pinnacle's 10 AM line closes ~half of any gap with the US median and moves toward it
  68-74% of the time. Next: confirm with tick data (true opens, minute timing).
- Derived 1H markets: books price them consistently (D1-D4 fail). Data: odds-data research/h1/ (SBR 1H open lines are pregame; SBR
  historical 1H "current" lines are IN-GAME for 2023-24..2025-26 - never use them as closes). Collector: h1-history.yml (manual).
- Unexplored derived markets: team totals and player props vs our own pricing (props_test/deriv paper tests already log US vs Pinnacle).

## Ideas parked
- NFL backtest of the college AGREE rule (~1,500-2,000 credits; user said not now).
- Wind-under teaser legs (+6): 76-79% per leg, no win-rate gain; could be a tag in nfl_teaser later.
- AGREE by Pinnacle limit: only testable live; the ev ledger does not store Pinnacle's limit (pin ledger does). Propose logging it.
- Earlier morning scan: AGREE bets at a game's first snapshot (9 AM) are by far the best (+31%/+48% train/holdout); whether 6-7 AM is
  even better can't be tested from 4-snapshot history. Scanner hours are the user's call.
- Wind alerts ~24 h early (bet before totals drop 1.65 pts): day-ahead forecasts as accurate, but 2024-26 at-close rates sit near break-even;
  both AIs said wait. Revisit once ~10 live wind bets have CLV.
- Execution: AGREE prices last only 22-28% of the time 3 h later (Y4) -> if alert-to-bet delays ever show up, that is real money.
  Expected value at current stakes ~$5-6/week; volume/stake, not edge, is the bottleneck.
- REJECTED Dec 14: skipping AGREE MLs +150..+300 to win more often (those MLs have the best CLV, +4.1%, 80% positive).

## Ruled out (cumulative; skip unless new evidence; details in EXPLORATION_LOG.md)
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

## Tools
- Gemini: auto/gemini.mjs via probe (default gemini-3.8-flash). Pro model id = gemini-pro-latest (gemini-3.8-pro does not exist; args=list shows ids). Good critic (caught opener-timing leakage).
- Other AIs: auto/ai_models.mjs via probe, OpenRouter free (`all` = up to 4 labs). Dec 14: nemotron-3-ultra and meta/muse-ember answered
  (muse flagged a duplicate-row issue worth checking: real in the raw file, no effect on bets); gemma-4 rate-limited; recursive/flint hung
  once -> added a 150 s per-model timeout. A full `all` run takes 5-8 min.
- Open-Meteo historical-forecast + previous-runs APIs work from the probe runner (chunk per city-season; 45 s timeouts).
- ESPN soccer scoreboard: one call per date (`dates=YYYYMMDD&limit=50`); ranges return HTTP 400.
- ESPN basketball scoreboard gives half/quarter linescores: site.api.espn.com/apis/site/v2/sports/basketball/<mens-college-basketball|nba>/
  scoreboard?dates=YYYYMMDD&limit=500(&groups=50 for D1). SBR serves 1st-half boards: /betting-odds/<sport>/<pointspread|totals|money-line>/1st-half/?date=.
- Odds API event odds: alternate_spreads/alternate_totals cost 1 credit per market per event (Pinnacle offers a short alt ladder too).
- WebSearch/WebFetch work directly in the session (no probe needed) for reading public pages.
