# Research state (handoff between daily runs)

Read this FIRST every run, then FINDINGS.md and EXPLORATION_LOG.md. Rewrite it at the END of every run so the next run picks up exactly
where this one stopped. Keep it under ~150 lines: current threads, not history (history goes in FINDINGS.md / EXPLORATION_LOG.md).

## Last updated
2026-12-15 daily run 04:55-06:15 ET (5 research credits). Read LINEMAKING.md too (how lines are made + our measurements).

## Quick start each run
- `python3 research/model_study/daily_status.py` (repo root) = record, ROI ±90% CI, CLV vs Pinnacle close, stuck picks, credits, for every ledger.
  Note: ledger `pnl` is per 1u staked; the script multiplies by stake_u. Shadow-ledger CLV includes prices never verified at the book
  (Dec 14: pin-led 10 of 12 checked were not offered) -> trust CLV only on alerted/verified picks.
- Data: `git worktree add -f /tmp/od origin/odds-data` (espn2, sbr2, oddsapi_hist, pinnacle archive). Hist dataset: `python3 research/model_study/hb.py`
  -> /tmp/model/hist_cands.pkl (~3 min; needs the worktree). research/strategy_tests/load.py reads /tmp/od.
- Probe workflow: commit auto/<script>, dispatch probe.yml (inputs script, args), read logs via `gh api .../runs/<id>/logs` (zip). Delete after.

## Live and real-money (Dec 15 morning)
- Real bets (excl. "line wasn't there"): 4-3, +1.06u, CLV vs Pinnacle close +3.2% (n=7; may be inflated for +1/+1.5 spreads, see Z6).
  Open 2 (Campbell +34.5 FD, Pacific/NMSU Under 136.5 FD, both Dec 15 night). Placement delay median ~14 min (0.4-72).
- NFL wind real ½u bets: none yet. nfl_teaser 1-0. nhl_goalie: 1 open (SJ ML -218, logged with pin_ev -3.8%).
- Credits: 10,435 left (Dec 15 ~10:00Z). Dec 14 used 180 (target 260). Research today 5 of 40.

## Ledger snapshot (Dec 15 morning)
- ev AGREE 5-4 CLV +5.2%; ev shadow 16-21 CLV +2.4%; pin-led 31-31 CLV +5.5% (availability 0/5 -> phantom); pass 34-37 CLV -0.6%;
  testbooks 7-9 CLV +2.0%; halves 1-0; props 5-2; FP NBA big 5-0, small 3-6; NFL 0-2. Availability sample: ev 4/8 really offered.

## Scanner logging (Dec 14, user-approved, logging only)
- ev / pass / test-books picks store pin_limit; up to 8 new shadow picks per run get an availability check (avail, avail_price,
  avail_at, avail_note; <= 6 credits/day). Confirmed working Dec 15 (daily_status prints it).

## Standing permission (user, Dec 15)
- "Just fix it on your own going forward": clear bugs, INCLUDING pricing-math bugs in the live scanner, are fixed directly (back with
  data, verify with ev-scan-now, log + report). New strategies/thresholds/markets/stakes/hours still need his yes.

## PENDING PROPOSALS (need the user's yes)
- P1 APPROVED + LIVE Dec 15 ~12:07 UTC (commit d40e930): auto/ev_scan.mjs effD() removes the (-0.5,+0.5) band when translating
  NCAAB/NBA spreads (pinFair + fairA). Verified: scan-now pass clean. Follow-ups: re-grade CLV of logged zero-crossing picks with the
  trim; rerun the AGREE backtest (hyp.py/grid.py, hb.py translation) with it; expect ~16% fewer AGREE spread alerts.
- P2 (Dec 14): suppress ½u "small" consensus-only alerts while the Pinnacle feed is failing.

## Open threads (pick up here)
0. Pinnacle outage Dec 14 resolved (feed ok Dec 15). Proposal P2 above still open.
0b. ALT-LINE PAPER TEST: auto/alt_test.mjs + alt-test.yml -> alt_ledger.json (<= 6 credits/day). Dec 15 repairs: skips FanDuel/
   Fanatics NCAAB (Odds API has no alt markets there; DK only), polls ev_ledger every 3 min in long windows (was fetched 45-80 min
   late), logs lag_min. KILL RULE (pre-registered): after 20 picks WITH lag_min <= 10 and main-rung edge >= 2% at fetch, median
   +1.5..+4.5 rung edge < 1% -> dead. Next: confirm a scheduled window ran today (gh runs of alt-test.yml) and new rows have lag_min.
   The first 3 rows (lag 44-82 min / empty FD ladders) don't count.
1a. TICK COLLECTOR (test-only, 0 credits) -> odds-data ticks/. Dec 15: also logs ESPN injury changes (s='inj', g=team, b=player,
   k=league, v=[status,date,comment], every 3rd pass) and tomorrow's SBR board after 5 PM ET. On ~Dec 21: latency_map.py. On ~Dec 28:
   gap_life.py (AGREE gap lifetime by book; Dec 15 first look: 5 gaps, median 3 min) and a first injury -> Pinnacle/US move timing
   study (define before looking: move = Pinnacle spread/total change >= 0.5 within 60 min after an NBA status change to Out/Doubtful
   for a player with >= 20 min/game; compare with matched no-news windows). SBR boards flicker (Fanatics toggles) -> merge re-opens.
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
4. FantasyPros NBA (checked Dec 15: working; scans 10:40 AM / 2:40 PM / 5:40 PM ET, GitHub often starts them 1-1.5 h late; 35-credit
   daily cap usually spent by the first scan, later scans reuse it; 1 Haliburton Dec 13 + 1 Sengun Dec 14 row ungraded = no box-score line,
   auto-VOID after 48 h -> confirm next run). Big vs small line: 5-0 vs 3-6 (n=14). Re-read at 50 and 100. NFL 0-2.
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

Dec 15: multi-book AGREE (too rare), favorite-spread -> ML carry-over (too few cases). Bug (not an edge): constant-slope translation across 0.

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
- research/strategy_tests/t_zero_cross.py / t_zero_calib.py: empirical spread translation (no-tie effect); /tmp/zc.pkl = SBR open/close + margins.
- research/model_study/gap_life.py: AGREE gap lifetime from ticks (merges SBR flicker).
- WebSearch/WebFetch work directly in the session (no probe needed) for reading public pages.
