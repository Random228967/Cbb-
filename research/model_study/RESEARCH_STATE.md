# Research state (handoff between daily runs)

Read this FIRST every run, then FINDINGS.md and EXPLORATION_LOG.md. Rewrite it at the END of every run so the next run picks up exactly
where this one stopped. Keep it under ~150 lines: current threads, not history (history goes in FINDINGS.md / EXPLORATION_LOG.md).

## Last updated
2026-12-18 deep session (user asked to resume after pausing Dec 16-18 to save Claude credits). Daily run re-enabled (4:55 AM ET).
Note: other sessions Dec 16-17 changed things: unit = $20; Props tab Make-bet needs 35% edge at your book; Bonuses tab + CFP boost
workflow; CBB tab hidden from nav; scanner uses Action Network when SBR is empty (SBR basketball/hockey empty since Dec 16); Fanatics
prices from Action Network dropped (stale).

## Quick start each run
- `python3 research/model_study/daily_status.py` (repo root; needs /tmp/od for the true-close CLV lines) = record, ROI ±90% CI, CLV vs Pinnacle close, stuck picks, credits, for every ledger.
  Note: ledger `pnl` is per 1u staked; the script multiplies by stake_u. Shadow-ledger CLV includes prices never verified at the book
  (Dec 14: pin-led 10 of 12 checked were not offered) -> trust CLV only on alerted/verified picks.
- Data: `git worktree add -f /tmp/od origin/odds-data` (espn2, sbr2, oddsapi_hist, pinnacle archive). Hist dataset: `python3 research/model_study/hb.py`
  -> /tmp/model/hist_cands.pkl (~3 min; needs the worktree). research/strategy_tests/load.py reads /tmp/od.
- Probe workflow: commit auto/<script>, dispatch probe.yml (inputs script, args), read logs via `gh api .../runs/<id>/logs` (zip). Delete after.

## Fixed Dec 18 (audit)
- Scanner used Action Network only when SBR was EMPTY; SBR returns partial boards (Dec 18: 1 of 35 NCAAB games) and past finals ->
  most games were skipped and 'an' picks never graded. Now: whichever source lists more games wins; each pick is graded from its own
  source (gid 'an…' -> Action Network). 23 stuck picks graded; scan count NCAAB 3 -> 121 (today+tomorrow).
- research/model_study/audit_ledgers.py re-grades every graded pick from its stored score/stat: 0 errors (2 test-book rows graded at the
  live-checked price, as designed). Run it each run.

## Bug sweep Dec 18 (user-requested full review; 3 reviewers + fixes, all verified with live runs)
- Scanner: cross-source duplicate guard (crossDup), field-level merge on save, pre-alert dedupe, small bets need Pinnacle feed ok, bets
  need Pinnacle seen THIS pass, notify.json read live each pass, 3-min live-check cache, closest-start matching, AN spread side check,
  no voids on feed failure / for real bets, grading falls back to the other source. Scan-now pass after: 121 NCAAB games, saves OK.
- Jobs: fp_tab no-projection guard + safe fetches + injury filter fix + alias names + REVIEW instead of VOID for your placed props;
  live_tests accent fix, wind bet only on a real DK price, bets only once the alert is sent (+ retry if outside hours); deriv void 72 h;
  saves retry 8x and fail loudly; morning grade crons moved to 08:0x UTC (DST-safe); cfp promo expiry; weekend early NFL props scan.
- App v10.16.0: GitHub errors no longer blank the bet list; alert links carry the ½ stake; checkmark sync race fixed + retry; per-section
  error isolation; Over/Under shown on alt lines; shared bet-size wording.
- KNOWN, NOT YET FIXED (next runs): ledgers + git history grow forever (archive graded picks > 30 days, skip unchanged PUTs); Kelly
  day-cap undercount (matters after 300 graded bets); out-of-band ledger edits can be overwritten by job saves (use an overrides file);
  app ledger.json sha race (old CBB tab); 'REVIEW' status shows as a plain tag; older one-off workflows still use the old push loop.

## Props rule (user, Dec 18)
- fp_tab labels bet-test NBA props: BET NOW (no injury question on either team, ESPN injuries + new absences after the projection) /
  WAIT (no button; re-checked by the 5:40 PM ET scan, then BET NOW + alert if the player himself is clear) / out. Alert on each new
  BET NOW. Closing lines now recorded on prop picks (close_* fields; close passes 6:35 + 9:35 PM ET, cap 16). props_test paused (cap 0)
  to fund it. Next: after ~2 weeks compare BET NOW-morning vs WAIT-then-bet results and CLV (fp_ledger close fields + fp_timing).

## Live and real-money (Dec 18)
- Real bets 7-4 +1.88u. TRUE-CLOSE CLV (clv_recheck.py): verified/alerted AGREE n=7 -5.0% (DK -8.5% n=3, FD -4.0% n=3); not-offered
  AGREE n=31 +3.9% (phantom). 4 real bets flagged "line wasn't there". Volume: ~1 verified DK/FD AGREE alert/day.
- Credits: 9,649 left (Dec 18 12Z), ~262/day. Research Dec 18: 0.

## Scanner logging (Dec 14, user-approved, logging only)
- ev / pass / test-books picks store pin_limit; up to 8 new shadow picks per run get an availability check (avail, avail_price,
  avail_at, avail_note; <= 6 credits/day). Confirmed working Dec 15 (daily_status prints it).

## Standing permission (user, Dec 15)
- "Just fix it on your own going forward": clear bugs, INCLUDING pricing-math bugs in the live scanner, are fixed directly (back with
  data, verify with ev-scan-now, log + report). New strategies/thresholds/markets/stakes/hours still need his yes.

## APPROVED RULES (user)
- 25-ALERT RULE (approved Dec 18): daily_status prints '25-ALERT RULE: n/25 ... true-close CLV'. When n >= 25 and CLV < 0, set
  auto/notify.json "agree_alerts": "paused" (stops AGREE alerts only; picks still logged + graded; scanner reads it each pass), commit,
  and tell the user in the summary. Stakes stay full size meanwhile (user did not pick the ½u option). Dec 18: 6/25 at -6.2%.

## Line-gap guard (Dec 18, user: "do what you think is best")
- Live guard stays at 2.0 pts (auto/ev_scan.mjs MAX_GAP). No live change made.
- 1.5 was a judgment call, not a data cut. Data (17 spread/total picks with a Pinnacle close): gap 0-1 n=6 +3.3% CLV; 1-1.5 n=2 +3.3%; 2.0 n=9 -0.4%. Too small to set a cutoff, and it conflicts with the Dec 10 backtest (1-2 pts = profitable), which is unrechecked.
- daily_status.py now prints "LINE-GAP BAND" lines each run. Revisit when every band with n>=30 has a true-close CLV. Also recheck the Dec 10 backtest.
- Missouri State +31.5 (Dec 18, FanDuel -120): the only book at 31.5; the rest at 29.5. Its edge was the line gap, DK at 29.5 was -6.4% EV. Pinnacle close fair (0.559) was recorded on the same line, so it is not an independent check.
- FIXED Dec 18 (app v10.17.1): the alert-opened card lost the alt lines. The alert link carried alt prices but not lines, so "Also" showed no "at +29.5". Scanner now sends each alt line and the pick line (ln) in the alert link (display only; no betting logic changed). Old alerts already sent keep the old display.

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
1a0. EXECUTION THREAD (top priority): each run, print daily_status true-close CLV for verified AGREE alerts; at 25 apply P3. Run
   research/model_study/who_moved.py: for alerts from Dec 18 on it reports 'book moved last' vs 'pinnacle moved last' (US-book line
   timeline from Action Network ticks). Pre-registered: if 'book moved last' alerts have CLV < 0 and 'pinnacle moved last' > 0 at >= 15
   each -> propose an alert-time filter (scanner would need to remember each book's last line change).
1a. TICK COLLECTOR (test-only, 0 credits) -> odds-data ticks/. Dec 18: SBR basketball/hockey empty since Dec 16 -> now also records Action
   Network every pass (ticks keep s='sbr', gid 'an<id>', no Fanatics); starts 6:45 AM ET; injuries only on change. US-book data for
   basketball exists Dec 14-15 (SBR) and from Dec 18 (AN). Latency map moved to ~Dec 28. Dec 15: also logs ESPN injury changes (s='inj', g=team, b=player,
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
