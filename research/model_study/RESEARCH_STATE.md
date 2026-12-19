# Research state (handoff between daily runs)

Read this FIRST every run, then FINDINGS.md and EXPLORATION_LOG.md. Rewrite it at the END of every run so the next run picks up exactly
where this one stopped. Keep it under ~150 lines: current threads, not history (history goes in FINDINGS.md / EXPLORATION_LOG.md).

## Last updated
2026-12-19 daily run (4:55 AM ET). Previous: Dec 18 deep session. Daily run is on (4:55 AM ET).
Dec 19: nothing beats the current rules (results_breakdown.py); real-bet misses = speed (gaps median 11 min); US median beats Pinnacle
in NCAAB disagreements (H4). 0 bugs, 0 research credits.

## Quick start each run
- `python3 research/model_study/results_breakdown.py` (step 5b: every group n/win/units/true-close CLV ±90% + 9-filter time holdout).
- `python3 research/model_study/daily_status.py` (repo root; needs /tmp/od for the true-close CLV lines) = record, ROI ±90% CI, CLV vs Pinnacle close, stuck picks, credits, for every ledger.
  Note: ledger `pnl` is per 1u staked; the script multiplies by stake_u. Shadow-ledger CLV includes prices never verified at the book
  (Dec 14: pin-led 10 of 12 checked were not offered) -> trust CLV only on alerted/verified picks.
- Data: `git worktree add -f /tmp/od origin/odds-data`. Hist dataset: `python3 research/model_study/hb.py` -> /tmp/model/hist_cands.pkl (~40 s).
- Probe workflow: commit auto/<script>, dispatch probe.yml (inputs script, args), read logs via `gh api .../runs/<id>/logs` (zip). Delete after.

## Fixed Dec 18 (details in FINDINGS.md) + known open items
- Scanner: AN vs SBR source choice + per-pick grading source; bug sweep (crossDup, merges, live-check cache, etc.); app v10.16-10.17.1.
- audit_ledgers.py re-grades every graded pick: run each run (Dec 19: 0 errors; 3 test-book rows at live-checked price by design).
- KNOWN, NOT YET FIXED: ledgers + git history grow forever (archive graded picks > 30 days, skip unchanged PUTs); Kelly day-cap
  undercount (matters after 300 graded bets); out-of-band ledger edits can be overwritten by job saves (use an overrides file);
  'REVIEW' status shows as a plain tag; older one-off workflows still use the old push loop.
- Scanner LINK_CAP spreads credits over days to MONTH END, not to the ~13th quota reset (allows up to 150 live checks/day in late Dec).
  Not binding yet; if credits run tight, divide by days to the reset instead (budget math; would be a bug fix).

## Props rule (user, Dec 18)
- fp_tab labels bet-test NBA props: BET NOW (no injury question on either team, ESPN injuries + new absences after the projection) /
  WAIT (no button; re-checked by the 5:40 PM ET scan, then BET NOW + alert if the player himself is clear) / out. Alert on each new
  BET NOW. Closing lines now recorded on prop picks (close_* fields; close passes 6:35 + 9:35 PM ET, cap 16). props_test paused (cap 0)
  to fund it. Next: after ~2 weeks compare BET NOW-morning vs WAIT-then-bet results and CLV (fp_ledger close fields + fp_timing).

## Live and real-money (Dec 19)
- Real bets 8-6 +0.83u (3 open), true-close CLV -1.5% (n=11); same vs US close (-1.4%). 8 of 22 attempts "line wasn't there"
  (5 FanDuel). Verified offered (mostly test books) n=80 CLV +0.5%; not offered n=67 +5.1% (phantom). 25-ALERT RULE 12/25, -1.7%.
- Credits: 9,144 (Dec 19 04Z). Dec 16-18 used ~370-480/day (manual sessions); scheduled baseline ~190-200/day -> ~4,100 at reset.
  Research Dec 19: 0.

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
- LINE-GAP BAND lines print in daily_status each run; revisit when every band has n>=30. Dec 19: the Dec 10 backtest can't be
  rechecked (zero-band trim leaves 6-9 AGREE bets per band). Missouri State +31.5 (FD, only book at 31.5) = classic gap pick.

## PENDING PROPOSALS (need the user's yes)
- Dec 19 step 5b: NO strategy change proposed (no group with n >= 30 beat the current rule on holdout CLV). Advice only: attempt
  bets within ~5 min of the alert (gap survival 80% at 3 min, 43% at 15 min).
- P1 LIVE Dec 15 (zero-band trim). Follow-ups done: clv_recheck uses it; hb.py rebuilt with it Dec 19 (AGREE at 3 books now mostly MLs).
- P2 (Dec 14): suppress ½u "small" consensus-only alerts while the Pinnacle feed is failing.

## Open threads (pick up here)
0. Pinnacle outage Dec 14 resolved (feed ok Dec 15). Proposal P2 above still open.
0b. ALT-LINE PAPER TEST: auto/alt_test.mjs + alt-test.yml -> alt_ledger.json (<= 6 credits/day). Dec 15 repairs: skips FanDuel/
   Fanatics NCAAB (Odds API has no alt markets there; DK only), polls ev_ledger every 3 min in long windows (was fetched 45-80 min
   late), logs lag_min. KILL RULE (pre-registered): after 20 picks WITH lag_min <= 10 and main-rung edge >= 2% at fetch, median
   +1.5..+4.5 rung edge < 1% -> dead. Next: confirm a scheduled window ran today (gh runs of alt-test.yml) and new rows have lag_min.
   The first 3 rows (lag 44-82 min / empty FD ladders) don't count.
1a0. EXECUTION THREAD (top priority): each run, print daily_status true-close CLV for verified AGREE alerts; at 25 apply the rule. Run
   research/model_study/who_moved.py: for alerts from Dec 18 on it reports 'book moved last' vs 'pinnacle moved last' (US-book line
   timeline from Action Network ticks). Pre-registered: if 'book moved last' alerts have CLV < 0 and 'pinnacle moved last' > 0 at >= 15
   each -> propose an alert-time filter. Dec 19: 1 vs 6 -> wait. Also check real-bet MISSING timelines in ticks (Dec 19: FD moved
   8/9/15 min after the alert on 3 of 4 misses).
1a. TICK COLLECTOR (test-only, 0 credits) -> odds-data ticks/. Dec 18: SBR basketball/hockey empty since Dec 16 -> now also records Action
   Network every pass (ticks keep s='sbr', gid 'an<id>', no Fanatics); starts 6:45 AM ET; injuries only on change. US-book data for
   basketball exists Dec 14-15 (SBR) and from Dec 18 (AN). Dec 19 first look (5 days): US books follow a Pinnacle move within 60 min
   only 15-25%; 55-70% never (NCAAB). gap_life n=30: median 11 min. Full latency map + decay on ~Dec 28. Dec 15: also logs ESPN injury changes (s='inj', g=team, b=player,
   k=league, v=[status,date,comment], every 3rd pass) and tomorrow's SBR board after 5 PM ET. On ~Dec 21: latency_map.py. On ~Dec 28:
   gap_life.py (AGREE gap lifetime by book; Dec 15 first look: 5 gaps, median 3 min) and a first injury -> Pinnacle/US move timing
   study (define before looking: move = Pinnacle spread/total change >= 0.5 within 60 min after an NBA status change to Out/Doubtful
   for a player with >= 20 min/game; compare with matched no-news windows). SBR boards flicker (Fanatics toggles) -> merge re-opens.
1. EPL soccer paper test / tripwire (new Dec 14): auto/soccer_test.mjs + .github/workflows/soccer-test.yml -> soccer_ledger.json. Scans 10:40 AM and
   7:40 PM ET (1 credit each, cap 3/day); 2 picks logged Dec 19 (Liverpool-Spurs draw Fanatics +300, Man U DK +650), grades 4:40 AM ET (ESPN scores + Pinnacle close from our odds-data archive -> pin_clv_ev).
   Logs DK/FD/Fanatics prices >= 2% over Pinnacle no-vig (tag agree = also >= 1% over other US books). First scan: 21 events, 0 logged.
   The idea FAILED its kill-check the same day (same-moment snapshots: 0 of 450 prices >= 2% over Pinnacle), so this is only a cheap
   tripwire for posting-moment openers. Retire it (delete workflow + script, keep ledger) on Dec 28 if < 5 picks logged. Grader verified
   offline with a mocked fetch (WIN/pnl/pin_clv_ev correct).
2. NFL wind real bets (and queue f): archived-forecast backtest passes overall (63%, n=216) but 2024-26 ~54-55% at close vs 55.6% break-even at -125.
   For every live wind bet record DK price, DK close, Pinnacle close and actual wind (CLV is the early judge). If live CLV <= 0 after ~15
   bets, propose tightening to -115 or better / 12+ mph. Data: research/data/nfl_wind_forecasts_2022_26.jsonl, script t_wind_fc.py.
3. Halves/team totals test (rewritten Dec 13): 1 graded. First read at ~50 graded.
4. FantasyPros NBA: 61-56 (n=117); big line 22-14 +4.15u (n=36), small 22-22 (n=44); your placed props 29-24 +3.35u (n=53). Haliburton/
   Sengun auto-VOID confirmed. Prop closes: 25 rows have close_line; line moved our way 4, against 1, same 20 -> too few. Re-read big
   vs small at 50 each. BET NOW vs WAIT: 6 rows -> first read ~Jan 1.
5. Pin-led ledger: CLV looks strong (+5% vs Pinnacle and US closes, n=51) BUT of pin-led picks the scanner live-checked, only 2 were
   really at the book and 10 were 'does not offer' -> mostly phantom/stale feed prices. Proposal plan CANCELLED Dec 14. Only revisit with
   CLV on live-verified picks (would need a scanner change = user approval).
6. nhl_goalie live test: 3-4 (n=7), logs DK close_price + clv_ev (vs DK close) but no Pinnacle close; starter_src 'espn/espn'.
   Next: add Pinnacle true-close CLV from the archive (lg NHL) when n >= 15.
7. Caesars/BetRivers (queue e): lean BetRivers (backtest +13.9% n=110 vs +4.6% n=101; live 5-3 vs 2-5); not significant. Re-read at 30 live each.
   If BetRivers is opened, the 10u/day cap would bind ~1 day in 7 (backtest) -> revisit the cap then.
7b. Y3 Pinnacle limit as anchor quality: re-read when ~50 AGREE/ev picks carry pin_limit (logging added Dec 14).
8. Queue still open: (c) slope recheck once ~100 AGREE bets; (d) FP news timing (needs prospective timestamps: FP news `created` vs our
   Pinnacle archive open->close; nothing historical to test) and NBA projection staleness; (g) higher min edge inside AGREE once
   >= 30 AGREE bets per bucket.

## Own-line program (Dec 14) — status
- Score-only ratings add nothing over Pinnacle + US consensus; derived 1H markets priced consistently (D1-D4). SBR historical 1H "current"
  lines are IN-GAME (never use as closes). Unexplored: team totals / props vs our own pricing (deriv + fp paper tests log them).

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
- Running multiple-testing tally: ~105 looks (Dec 19), 0 new bettable edges since the AGREE rule.
- WebSearch/WebFetch work directly in the session (no probe needed) for reading public pages.
