# Exploration log (one entry per idea, failures included)

Format: date | hypothesis (written BEFORE looking at results) | data | result | verdict | AI critiques. Count variants tried; discount for multiple testing.

## 2026-12-14 (first exploration run)

Each hypothesis below was written into this log before its result was computed:
- X1 EPL soccer, "AGREE" at US books: a DraftKings/FanDuel/Fanatics 3-way price that beats the other books' median no-vig
  price by 3%+ at the open shows positive CLV vs the other books' close and positive ROI. Train = 2024-25 + 2025-26 seasons,
  holdout = 2026-27 (Aug-Dec 2026). Judge by CLV first.
- X2 EPL draws: the draw at the best of DK/FD/Fanatics closing price returns > 0 ROI (US-book draw underpricing). Prior: likely negative (3-way vig ~6%).
- X3 EPL favourite-longshot: ROI by price bucket at the best US close; expect longshots worst. Only actionable if some bucket is > 0 after vig on train AND holdout.
- X4 NCAAB long layoffs: when BOTH teams have 7+ days since their last game (finals/holiday breaks), the Under at the
  closing total wins > 52.4%. Variants pre-set: both 7+, both 10+, either 7+. Train 2023-24 + 2024-25, holdout 2025-26 + 2026-27 so far.
- X5 NFL wind with FORECASTS instead of actual wind (the real-money rule runs on forecasts): for outdoor games 2022-26, take
  Open-Meteo's archived forecast for the kickoff hour (historical-forecast API = same-day forecast; previous-runs API day1/day2 = issued
  ~24/48 h earlier). Hypothesis: unders at the close with forecast sustained wind >= 10 mph win >= 55% and within ~3 pts of the
  actual-wind rule on the same games. Failure = forecast rule <= 52.4%.
- X6 NHL puck line vs moneyline at the same book (ESPN/DK closing lines 2022-26): fit P(fav wins by 2+) as a function of the
  ML no-vig win prob on 2022-23..2024-25; on 2025-26 + 2026-27 holdout, bet the puck-line side whose price beats the fitted probability
  by 3%+. Hypothesis: positive ROI on holdout (cross-market inconsistency inside one book).
- X7 NFL cold and wet games WITHOUT wind (wind < 10 mph, outdoor): (a) kickoff temp <= 25 F, (b) precipitation >= 0.5 mm in the
  kickoff hour -> Under at the close wins > 52.4%. Train 2018-2023, holdout 2024-2026. 2 variants.

### Results (2026-12-14)
Variants tried today: X1 4 thresholds x 3 books, X2 3 seasons, X3 7 buckets, X4 3, X6 6, X7 2 (+ altitude per-season check, AGREE ML-price split 3).
At ~40 looks, expect ~2 false "passes" at z~2. Nothing below is accepted on z alone.

- X1 EPL AGREE-at-open — PROMISING, NOT PROVEN -> paper test. Script research/strategy_tests/t_epl.py (+ t_epl_hold.py joins 2026-27 scores
  from ESPN). Edge >= 3% vs other books' OPEN, CLV vs other books' CLOSE: FanDuel n=143 CLV +11.2% (77% positive), Fanatics n=40 +11.4% (78%),
  DraftKings n=81 -3.6% (37%). Same sign all 3 seasons. ROI: FanDuel -13% +-26, Fanatics +59% +-63, DK -21%; holdout 2026-27 (n=25) CLV +9.4%,
  ROI +38% +-71. Leakage check after Gemini's critique (reference = bet365 OPEN only): FanDuel CLV +5.6% (65% pos, n=196), Fanatics +7.1%
  (68%, n=91), DK -4.5%. Baseline (all opening prices, no selection): every US book -6..-8% CLV (3-way vig), so selection matters.
  Data note: SBR's 2025-26 EPL file holds each match twice (second copy has no odds) -> no effect on bets (checked after an AI flagged n).
  AI critiques: Gemini-3.8-flash, Nemotron-3-ultra, Muse-ember, Flint all named X1 the most likely artifact: SBR openers are not simultaneous,
  so "FanDuel beat the others' opener" can mean the others opened later with news. Nemotron's "CLV +11% with ROI -13% is impossible" is wrong
  (3-way prices ~+250, SE ~15% at n=143). Agreed fix = same-moment comparison vs Pinnacle -> PAPER TEST soccer_test.mjs (below).
- X2 EPL draws at best US close: ROI -0.6% / +1.7% / +16.9% (n=377/359/95) but CLV -3.5..-6% every season -> FAIL (no price edge).
- X3 EPL price buckets: no bucket positive on CLV; longshots (<20%) -17.5% ROI -> FAIL.
- X4 NCAAB long layoffs -> unders: both 7+ days train 49.1% (n=379), holdout 49.7% (n=197); both 10+ 41.7% / 56.5% (tiny) -> FAIL.
  (First game of the season excluded; without that fix 'both 7+' was all November openers.)
- NBA altitude overs (queue item a): by season 56/48/51/61/61/43% (current n=23, 10-13). All 4 AI reviewers: multiple-testing noise.
  -> RULED OUT, no paper test built (thread closed).
- X6 NHL puck line vs same-book ML: book PL agrees with its own ML (model 0.393 vs book 0.389 vs actual 0.393); every threshold loses
  in train and holdout (-2..-46%) -> FAIL.
- X7 NFL cold (<=25 F) / wet (>=0.5 mm) calm-wind unders: cold 47% train (n=17) / 77% holdout (n=13); wet 62% (n=50) / 43% (n=21)
  -> FAIL (flips between splits, tiny n).
- Decision support (queue e), NCAAB AGREE backtest by book (hb.py/best.py, Jan-Mar + Nov-Dec 2026): BetRivers n=110 ROI +13.9% (SE 11),
  Caesars (williamhill_us) n=101 +4.6% (SE 10); live test ledger BetRivers 5-3 CLV +2.3%, Caesars 2-5 CLV +1.2%. Lean BetRivers, weakly
  (AIs: neither significant; Kambi books may limit fast). Keep the testbooks ledger running.
- Preference check (win more often): at DK/FD/Fanatics, AGREE bets excluding moneylines +150..+300: win 67% vs 50%, ROI +35% vs +21%,
  but units +23.4 vs +34.8 over 50 days (gives up ~1/3 of profit, ~0.2u/day). Those MLs were positive in train (+4%) and holdout. Option only.
- X5 NFL wind with FORECASTS — PASS overall, WEAKER since 2024. Script research/strategy_tests/t_wind_fc.py, data research/data/nfl_wind_forecasts_2022_26.jsonl
  (970 outdoor games 2022-26; Open-Meteo historical-forecast = same-day forecast f0; previous-runs p1/p2 = issued ~24/48 h earlier, 2024+ only).
  Forecast vs actual wind correlation 0.80 (same day), 0.75 (day ahead).
  Live rule on forecasts (f0 >= 10 mph or gusts >= 25): unders 63.0% (n=216, z=3.8, +20.5% ROI at ESPN close) vs actual-wind rule 61.8% (n=251).
  By season (live rule): 2022 69% (55), 2023 75% (36), 2024 45% (42), 2025 63% (46), 2026 56% (32).
  2024+ games with day-ahead data: f0>=10 53.6% (n=112), p1 (24 h ahead) 54.2% (n=153), p2 (48 h) 56.1% (n=173) -> the night-before forecast
  is as good as same-day (queue item f answered: no reason to wait for the 8-h window, but no gain from betting earlier either on this data).
  Forecast wind 10-14 mph 61.6% (n=151); 14+ 60.8% (n=51): no extra gain from stronger wind.
  CAUTION for the real-money rule: 2024-26 pooled ~55% at the close, while break-even at the rule's worst allowed price (-125) is 55.6%.
  Not a rule change (one weak season, n small); flagged to the user; track live CLV of each wind bet vs the DK close.
  No AI critique needed (no new test; robustness check of an existing rule).
- X8 NFL wind games as TEASER legs: the Under teased +6 points (close total + 6) in wind games wins >= 78% (break-even for a
  2-team 6-pt teaser at -120 is 73.85% per leg). Baseline = all outdoor games' teased unders. Data: actual wind 2018-26 and forecast 2022-26.
  X8 result: teased-under (+6) legs in wind games 76.3% (actual wind, n=482; 2024 61%), forecast live rule 78.7% (n=216; by season 80/86/69/85/69%).
  All outdoor games 71.0%, calm 68.9%. A 2-team teaser of two such legs wins ~60% of tickets (+7..+13% EV at -120): same win rate and
  similar EV as the straight under, more variance in leg pairing, and windy games rarely come in pairs -> no improvement for the user's
  "win more often" goal. PARKED (could add a tag to the nfl_teaser test later; not worth touching live_tests.mjs, which holds real-bet logic).
- Side check pin-led ledger vs history: live pin-led picks (logged a median 4.6 h before tip) keep 78% of their estimated edge at
  Pinnacle's true close (est +7.2%, CLV +5.6%, n=56), while history kept ~15% (est +6.2%, CLV +0.9%, n=96, ROI -9.5% +-10). History's
  "close" is the last of 4 daily snapshots, so for games <3 h away its CLV is mechanical (= the estimate): treat hist-snapshot CLV under
  ~3 h as unusable. No pattern by Pinnacle limit in the live pin ledger (n=56). Pin-led stays watch-only; judge at 100 graded on true-close CLV.
- X9 AGREE by Pinnacle's posted limit (hist pin_lim): hypothesis = AGREE bets when Pinnacle's limit is at/above the median have
  higher ROI than below-median, in BOTH train and holdout (a mature Pinnacle line is a better anchor).
  X9 result: not testable (Odds API history has no Pinnacle limits; only the live pin ledger stores them). Parked.
- X10 AGREE by Pinnacle's move since the previous snapshot (hist pin_move, signed by side): hypothesis = the sign groups
  (>0, 0, <0) differ in ROI in the SAME direction in train and holdout.
  X10 result: Pinnacle moved AWAY from the bet since the prior snapshot: train -46.7% (n=32) but holdout +9.5% (n=25); TOWARD: +11.3% / +7.9%
  -> FAIL (no consistent split). By-product: AGREE bets at a game's FIRST snapshot (no prior Pinnacle line seen, mostly the 9 AM pull)
  returned +31.5% (n=152) train and +47.6% (n=57) holdout vs ~+5% later: same as the known "morning picks best" timing finding, not new.
- Stale-line trap check: both real bets the user marked "line wasn't there" (Under 150.5 Dec 12, Under 144 Dec 13) were Fanatics picks sent
  before the Dec 13 09:39 ET fix that live-checks Fanatics itself; nothing missing since. No action needed.
- X11 EPL at the CLOSE (closes are near-simultaneous, so less of the opener-timing problem): FD/DK/Fanatics closing 3-way price
  that beats the other books' closing no-vig median by 3%+ -> ROI > 0 in each of 2024-25 and 2025-26 (and holdout 2026-27).
  X11 result: FAIL. Outlier US closing prices lost: 2024-25 -47.8% (n=45), 2025-26 -45.3% (n=32), 2026-27 n=7. In EPL the other US books'
  consensus is not a trustworthy anchor; any soccer edge must be measured against Pinnacle (which the paper test does).
- nhl_goalie live test coverage: ESPN probables rarely confirm both starters (Dec 13 5:40 PM ET: 3 games, 1 with both confirmed;
  later scans 0-1). The test may log almost nothing. Next step: find a free pre-game confirmed-starter source reachable from the runner.
- X12 AGREE by how many books have posted the game (hist nbooks): hypothesis = thinner markets (nbooks <= median) give higher
  ROI than thicker ones in BOTH train and holdout.
  X12 result: same direction both splits but ~1 SE: <=9 books +19.6% (n=177) vs 10 books +7.8% (n=109) train; +56.5% (n=23) vs +18.4% (n=111)
  holdout. Both groups profitable, so no filter; at most a future sizing input. Logged as WEAK/CONSISTENT, no action.
- X13 Expectation sim (not an edge test): bootstrap whole days of backtest AGREE bets at DK/FD/Fanatics (and +BetRivers), with
  each bet's profit cut by a flat 0.10u so ROI is ~half the backtest (planning assumption), flat 1u. Output: chance a week / month is up.
  X13 result (flat -0.10u/bet haircut, ML cap +300): DK/FD/Fanatics 22.7 bets/wk (backtest rate; live has been far lower), ROI +11%: week up 67%,
  month up 83% (median +10.9u, 10th pct -3.9u). Without MLs +150..+300: 9.4 bets/wk, ROI +25%, week up 72%, month up 91% (median +9.9u,
  10th pct +0.3u). +BetRivers: 38 bets/wk, month up 84%, median +13.4u. The cost of dropping +150 MLs depends on the haircut: ~10% of profit
  with a flat haircut, ~1/3 with a proportional one. Offered to the user as an option matching his "win more often" preference.
  Fix (test-only code, nfl_wind logic untouched): live_tests.mjs nhl_goalie now also reads DailyFaceoff's public starting-goalies
  page (Next.js JSON, free, reachable from the runner). For Dec 13 it showed all 4 games with both starters "Confirmed" (ESPN: 1 of 3).
  A side counts as confirmed if ESPN or DailyFaceoff confirms; picks record starter_src. Same backup rule (<35% of starts) as the backtest.
- Brainstorm (Gemini 3.1 Pro) gave 8 ideas; 3 testable now and pre-registered with Gemini's exact filters before looking:
  X14 NFL heat: temp >= 85 F in Sep/Oct, outdoor -> Under at close > 52.4% (train 2018-22, holdout 2023-26).
  X15 CFB home underdogs whose spread did not move open->close -> cover > 52.4% (train 2018-22, holdout 2023-25).
  X16 NHL split opening totals across US books (max - min >= 0.5) -> Under at the MAX open total wins more than the price implies
      (sbr2 per-book opens, 2024-25 train, 2025-26 + 2026-27 holdout).
  X14 result: heat unders 57.9% train (n=38), 46.7% holdout (n=30) -> FAIL.
  X15 result: ESPN CFB open lines exist only 2023-25; static-line home dogs 44.9% (n=156) vs all home dogs 51.1% -> FAIL (if anything the reverse).
  X16 result: best-price Under at the highest opening total: 2024-25 +6.0% (n=706, ±3.4), 2025-26 +0.3% (n=742), 2026-27 -0.6% (n=227);
  at DK/FD/Fanatics +3.3% / +2.7% / -7.4% -> FAIL on holdout. Data note: SBR NHL opens contain a few absurd prices (one uncapped run
  showed +19% ROI at a 56% vs 55.6% win rate); cap prices to -250..+200 in any future SBR work.
  Gemini's other 5 ideas need data we don't have in usable form (minor-network neutral sites = mostly the already-failed untelevised test;
  NBA late Pinnacle reversals = only 84 NBA snapshots; EPL opening-total variance = opener-timing problem; elite goalie vs high total =
  needs save% history). Not pursued.
- X17 Wind-bet timing (queue f), ESPN open vs close 2018-26, wind >= 10 or gusts >= 25 (actual): totals fall 1.65 pts open->close
  in wind games vs 0.76 in all games; unders at the OPENING total won 63.1% (n=160) vs 60.1% at the close (n=486). Combined with X5
  (day-ahead forecast as accurate as same-day for this rule), betting the evening before at the higher number looks better than waiting for
  the 8-h window. Price buckets at close too small to judge (-111..-119: 53%, n=47). -> PROPOSAL to the user (live-rule change, his call):
  allow wind alerts from ~24 h before kickoff when the day-ahead forecast is >= 10 mph / gusts >= 25. Caveat: 2024-26 seasons weaker.
- X18 AGREE by slate size: hypothesis = on big slates (top-third of days by number of NCAAB games in the snapshot data) US books
  are slower, so AGREE ROI is higher on big-slate days in BOTH train and holdout.
  X18 result: big slates +20.8% vs +8.4% (train) but +15.1% vs +33.2% (holdout) -> FAIL (direction flips). Volume note: big-slate days give
  ~2-2.5x the AGREE bets per day (train 17.1 vs 6.9 at all books), so the 10u/day cap matters most on Saturdays.
- AI critiques of the two proposals (06:00 ET; Gemini-3.8-flash + Nemotron-3-ultra):
  P1 wind alerts 24 h early: both note the day-ahead rate (54.2% at the CLOSE total) is under the -125 break-even and early lines may have low
  limits. Fair, though the early bet gets the higher (pre-drop) total. -> DOWNGRADED to parked: not proposed until live wind bets show CLV.
  P2 skip AGREE MLs +150..+300: both call it overfit and +EV-discarding. Gemini's check run: those MLs (snapshots > 3 h before tip) had CLV
  +4.1% vs Pinnacle (80% positive, n=121) vs +1.6% (62%) for the rest -> they are the BEST bets by CLV. -> REJECTED. Winning more often this
  way would cost real edge; the user's preference applies only when EV is similar, and here it isn't.
- Live CLV by book (all scanner ledgers): no book stands out as stale-trap; Fanatics AGREE-tagged CLV +4.1% (n=16), FD +1.3% (15), DK +3.3% (5).
- Queue c note: hist AGREE (>3 h out) by line translation: spreads 1.5-2 pts est +4.4% -> CLV +2.4% (n=59); totals 1.5-2 pts est +3.6% ->
  CLV +0.4% (52% pos, n=77). Translated TOTALS keep little edge on CLV (but CLV here uses the same translation, so partly circular).
  Watch live totals with line_gap >= 1.5 when n allows; candidate for a tighter totals gap cap.
- X19 NHL back-to-backs -> overs: (a) either team on the 2nd night of a back-to-back, (b) both -> Over at the close wins > 52.4%.
  Train 2022-23..2024-25, holdout 2025-26 + 2026-27.
  X19 result: either B2B overs 47.3% (n=693) / 49.5% (n=455); both B2B 47.5% / 40.4%; final minus closing total ~0 -> FAIL (market prices it).
- X20 NFL second meeting of the same two teams in a season (divisional rematch): (a) Under at close > 52.4%, (b) the team that
  LOST the first meeting covers > 52.4%. Train 2018-22, holdout 2023-26.
  X20 result: rematch unders 47.1% (n=227) / 44.3% (n=158) -> FAIL; first-game loser covers 50.2% / 52.2% -> FAIL.
  Post-hoc only (NOT pre-registered, do not act): the mirror, rematch OVERS, was 52.9% / 55.7%. Lead for fresh data only: re-check on
  the remaining 2026 season + 2027 before anything else (expect noise).
- X1 follow-up, the agreed kill-check, 30 credits: 3 Odds API historical EPL snapshots (Tuesdays 17:00Z Oct 27, Nov 3, Nov 24 2026;
  61 events, data research/data/epl_oddsapi_snapshots_2026.jsonl, script t_epl_same_moment.py). Same-moment edge vs Pinnacle no-vig:
  DraftKings mean -6.4% (max -2.7%), FanDuel -6.5% (max -0.6%), Fanatics -5.5% (max +0.5%); 0 of 450 prices >= +2% (BetRivers had one +15.8%
  outlier). Today's live paper scan: 0 of 96. -> The SBR "FanDuel/Fanatics opener" edge is essentially a timing artifact: at any fixed
  moment these books sit ~6% (the vig) below Pinnacle. VERDICT: X1 FAILED its kill-check. Paper test kept only as a 2-credit/day tripwire for
  posting-moment openers; retire it on Dec 28 if it has logged < 5 picks.
- nhl_goalie backtest by season (rerun for the live test): ROI +15.2% (n=335), +17.0% (327), +3.6% (371), +8.3% (329), -6.4% (79, this season).
  Away-backup fades won 56.8% (n=845). The live test (now able to log via DailyFaceoff) is the real check of the close-line caveat.
- X21 NCAAB neutral-site games: hypothesis = the ESPN-designated "home" team's ATS at the close is off 50% in the SAME direction
  in train (2023-24, 2024-25) and holdout (2025-26, 2026-27) by >= 2.5 pts of win rate (books mis-applying home court).
  X21 result: designated-home ATS 52.0% (n=1470) train vs 47.6% (n=1010) holdout -> FAIL (flips). Post-hoc only: neutral-site designated-home
  DOGS 52.2% / 52.6% (n=485/352), below the 52.4% needed at -110; not actionable.
- X22 NCAAB second conference meeting (rematch in the same season): Under at close > 52.4% in both splits (teams know each other's sets).
  X22 result: rematch unders 49.8% (n=2,822) / 51.6% (n=1,406) -> FAIL. College totals at the close look efficient across every split tried.
- X23 NBA nationally televised games (ESPN/ABC/TNT/NBA TV/Prime/NBC in the tv field): Under at the close > 52.4% in both
  train (2021-22..2023-24) and holdout (2024-25..2026-27) (public bets overs in marquee games).
  X23 result: national-TV NBA unders 50.4% (n=1,067) / 51.0% (n=1,086) -> FAIL (below 52.4%; a 1.5-2.5 pt gap vs non-national is real-ish
  but not bettable at -110).
Day total: 23 hypotheses/variants families tested (X1-X23), 0 new bettable edges; 1 strong robustness result (wind on forecasts), 1 tool
fix (nhl_goalie starter source), 1 cheap tripwire. Pass rate is what an efficient market predicts; keep logging failures so they are never rerun.
- Pin-led ledger, second close: CLV vs US-consensus close +4.8% (80% positive, n=51) alongside +5.1% vs Pinnacle close: the US
  books moved to Pinnacle's side, so the live pin-led edge looks real. Will propose ½u real bets at 100 graded if it holds (after AI critiques).
- Verified the nhl_goalie change offline (mocked ESPN/DFO/NHL/DK fetches): an ESPN "expected" backup + DFO "Confirmed" both sides -> 1 pick
  logged with starter_src dailyfaceoff/dailyfaceoff; wind/teaser paths untouched. Also spot-checked all 14 pin-led grades from Dec 13 (1-12
  despite +6.4% CLV): every grade is correct; bad night, not a bug.
- Wong teaser dog legs (+1.5/+2.5 teased 6), current 2026 season from ESPN closes: 79.5% (n=39); every season 2018-26 72-81%. Still holding;
  break-even 73.85%/leg at -120. (nfl_teaser live test has 1 leg; ~3 qualifying legs a week is normal.)
- Pin-led reality check after Gemini's critique ("feed latency / phantom CLV: the price may never have been there"):
  of the pin-led picks the scanner actually live-checked at the book, only 2 were really available ("verified") and 10 were "does not offer"
  (+6 more blocked for a 3-pt line gap). So most pin-led prices are stale/phantom feed lines, and their +5% CLV is mostly unexecutable.
  -> The "propose ½u pin-led bets at 100 graded" plan is CANCELLED. If ever revisited, judge ONLY verified picks (needs the scanner to
  live-check pin-led candidates, a scanner change the user must approve).
  Contrast: AGREE candidates the scanner live-checked: 8 alerted (price really there), 4 not offered, 10 blocked for a 3-pt line gap. So AGREE
  prices are usually real (8 of 12 non-gap) while pin-led ones mostly are not (2 of 12): the "other US books must agree" leg filters out
  stale feed prices. This is a second, independent reason the AGREE rule works and pin-led doesn't.
- Gap-block audit: every "line 3 pts from the other books' median" block was a team at +1.5 where the market had -1.5 (split
  pick'em lines or a side-swapped feed). Blocked AGREE candidates went 3-6. The block is doing its job; keep it.
- X24 NBA/NHL/NCAAB moneylines at the CLOSE without Pinnacle (SBR per-book closes): DK/FD/Fanatics ML that beats the other books' closing
  no-vig median by 3%+ -> ROI > 0 in each season. (EPL version failed badly, X11; this checks whether US-only consensus works anywhere.)
  X24 result: NBA -25.2% (n=24) / +11.1% (45); NHL -12.6% (16) / -60.9% (9); NCAAB -5.2% (220) / +8.5% (153) -> FAIL. US-only consensus at
  the close is not an anchor anywhere; Pinnacle is the necessary leg (consistent with Finding 4 of Dec 12).
- 10u/day cap check (backtest AGREE, ML cap +300): at DK/FD/Fanatics the cap bound on 1 of 39 days (4 bets lost); with BetRivers added it
  would bind on 7 of 49 days (17 bets, ~6% of volume). Only matters if BetRivers is opened; then revisit the cap.

## 2026-12-14 (second run, 10:50 ET) — latency / execution focus
Running tally before today's second run: ~47 looks (X1-X24 families incl. variants). Hypotheses below written BEFORE computing.
- Y1 Book latency / edge persistence (Odds API historical snapshots, NBA+NCAAB, 10 AM/1 PM/4 PM/6:30 PM ET or 2-snapshot days):
  for every same-line price at DK, FD, Fanatics, Caesars (williamhill_us), BetRivers that is >= 2% over Pinnacle's no-vig at snapshot k
  (k not the last pre-tip snapshot), measure (a) PERSISTENCE = share still >= 2% over Pinnacle at k+1 at the same book/line,
  (b) CLV = that price vs Pinnacle's last pre-tip snapshot no-vig. Hypothesis: Caesars and BetRivers persist longer than DK/FD
  (slower to follow Pinnacle) and their +2% prices still have CLV > 0. Train = Jan-Apr 2026, holdout = Nov-Dec 2026.
  Variants: 5 books (primary, pooled markets), 5x3 book-market cells descriptive only.
- Y2 Moved-vs-static split of Y1: a +2% price where Pinnacle moved >= 1.5% toward that side since the previous snapshot while the
  book's own price did not move (< 0.5%) ("stale book after a Pinnacle move" = latency) vs a static disagreement (Pinnacle did not move).
  Hypothesis: the moved/stale group has higher CLV and ROI > 0 in BOTH train and holdout. 2 variants.
- Y3 Pinnacle limit as an anchor-quality signal (ev_pin_ledger / ev_pass_ledger picks with pin limit logged): CLV vs Pinnacle close
  is higher when Pinnacle's limit at log time is >= the league median than below it. Early read only (n ~60), 1 variant per ledger.
- Y4 AGREE time-sensitivity (same data as Y1; AGREE = >= 2% over Pinnacle AND >= 1% over other US median, NCAAB only):
  hypothesis (a) fewer than half of AGREE prices are still AGREE 3 h later (act fast); (b) the ones that disappear had HIGHER CLV
  than the ones that stayed (books fix real edges; edges that linger are Pinnacle noise). Train/holdout as Y1. 1 variant.
### Results (2026-12-14, second run) — scripts research/strategy_tests/t_latency.py, t_agree_persist.py
- Y1 FAIL (book order unstable; FanDuel persists most, 46%/32%; Caesars 30%->9%, BetRivers 17%->39%). Descriptive only.
- Y2 FAIL (moved vs static CLV equal in both splits).
- Y3 INCONCLUSIVE (direction right, n=58). Re-read with AGREE pin_limit.
- Y4 (a) PASS: 22-28% of AGREE prices last 3 h. (b) FAIL: lasting vs gone CLV flips between splits.
AI critiques: Gemini (gemini-pro-latest) and Muse Ember 1.1 (OpenRouter free): 3-h grid confounds latency with feed caching; holdout n tiny;
define moves as sustained and follows as closing >= 50% of the move -> adopted in latency_map.py before any tick data was analysed.
Running tally: ~47 + 7 (Y1 5 books + Y2 2 + Y3 2 + Y4 2, counted as families) ~= 54 looks, 0 new bettable edges today.

## 2026-12-14 (third session, user-requested free exploration: OUR OWN LINES)
Own line = research/ownline/ratings.py: walk-forward score-only NCAAB ratings (offense/defense points ridge, HCA, 90-day decay,
fading prior from last season). Tuned ONLY on 2023-24 (+ prior carry on Nov-Dec 2024): half_life 90, lam 0.1, carry 0.95, lam0 20/14 d.
Accuracy (MAE vs final margin, lined games): Jan 9.25 vs DK/ESPN close 8.66; Feb 8.93 vs 8.77; Mar 8.84 vs 8.69; Nov 10.60 vs 9.38;
Dec 10.28 vs 8.88. Totals ~0.5 worse than close. As expected, it does not beat the close; the tests below ask whether it ADDS to Pinnacle.
Hypotheses written BEFORE computing:
- O1 Pinnacle move direction: when our spread differs from Pinnacle's FIRST Odds API snapshot by >= 3 pts, Pinnacle's last pre-tip
  snapshot moves toward our number in > 55% of the games where it moved (train Jan-Apr 2026 / holdout Nov-Dec 2026). Same test on the
  DK/ESPN BET open->close (ESPN data): screen 2024-25, holdout 2025-26 + 2026-27. 2 variants.
- O2 Win-rate filter for AGREE: among AGREE candidates (hist_cands, NCAAB spreads + totals, first sighting per bet), the ones our
  model also likes (model's P(bet wins at the bet's line) >= 0.5, normal sd 11 spread / 17 total) win >= 5 pts more often than the
  ones it dislikes, in BOTH train and holdout, with CLV not lower. 1 variant (+ moneylines descriptive).
- O3 Benchmark (expected FAIL): our model vs the DK/ESPN BET close, |diff| >= 4 pts -> ATS > 52.4% on screen and holdout.
O1 result: Pinnacle first->last moved toward our number 50.6% (train, n=176) / 56.8% (holdout, n=176) -> FAIL (not both > 55%):
Pinnacle's open already contains what a score model knows. DK/ESPN BET open->close moved toward ours 61.4% (screen, n=1,026) /
63.5% (holdout, n=1,290), +1.1 pts -> PASS (build season 49%: cold start, no prior). The US opener is the weak line, not Pinnacle's.
O3 result: 48.8% / 49.6% ATS vs the close -> FAIL as expected (the close is efficient against a score model).
New hypotheses (written after O1, before computing):
- O4 Bet our side at the DK/ESPN BET OPEN when |own - open| >= 3 pts: ATS (graded vs the open line) > 52.4% in screen AND holdout,
  and the close moved toward us (CLV) on average. (The retired market-ratings "opener" job did this with MARKET ratings and was ~flat
  live; score ratings are different information.) Variants: 3 and 4 pts.
- O5 "Model in place of Pinnacle": SBR per-book OPENING lines (2023-24..2026-27): a DK/FD/Fanatics opening spread that beats the other
  books' opening median by >= 1 pt AND our model favours that side by >= 2 pts vs the bet line -> ATS > 52.4% in screen and holdout.
  (This is the AGREE idea for games Pinnacle hasn't posted.) 1 variant.
O4 result: our side at the DK/ESPN BET open, |own-open| >= 3: ATS 51.1% (screen, n=1,516) / 50.7% (holdout, n=1,730); >= 4: 52.0% / 52.1%
-> FAIL (< 52.4%) even though the close moved ~1 pt our way (CLV +0.75..+1.15 pts). Post-hoc only (NOT pre-registered): in those same
games our side went 48.4% / 47.3% against the CLOSE, i.e. the fade at the close won 51.6% / 52.7% -> possible overreaction after the
move; needs fresh data (Dec 2026 onward) before anyone looks at it again.
O2 result: AGREE spreads+totals where our model agrees vs disagrees: train 63.9% (n=72) vs 57.4% (n=47); holdout 60.0% (n=40) vs
67.6% (n=34) -> FAIL (direction flips). Our score model adds nothing on top of Pinnacle + US consensus. MLs descriptive: no pattern.
O5 result (SBR per-book OPENERS, graded at the opening line + price): US-outlier opener (>= 1 pt better than the other books' opening
median) + our model favours the side by >= 2 pts: build 57.1% ATS +8.0% ROI (n=615), screen 57.1% +7.1% (n=420), holdout 56.7% +6.8%
(n=1,106). Outlier openers WITHOUT the model filter: 54.5-56.8%; model disagrees: 53.3-54.9%. Model >= 4 pts: 59.5% +12.1%.
-> PASSES on paper and the model filter adds ~3 pts of win rate in every split. BIG CAVEAT: SBR openers are not simultaneous (the same
flaw that killed the EPL idea), and rows are per book (same game counted up to 3x). Needs the same-moment kill-check below.
- K5 kill-check (written before computing): same idea on SAME-MOMENT Odds API snapshots (NCAAB, Jan-Apr 2026 train / Nov-Dec 2026
  holdout): DK/FD/Fanatics spread >= 1 pt better than the median of the OTHER US books (BetMGM, Caesars, BetRivers, ESPN BET + the other
  two) at the same snapshot, first sighting per game-side (best of my books), our model >= 2 pts on that side. Pass = ATS > 52.4% and
  CLV vs Pinnacle's last snapshot > 0 in BOTH splits. Also report without the model filter and with Pinnacle agreeing (AGREE overlap).
K5 result: on same-moment snapshots our model does NOT help: model >= 2 pts 50.3% ATS (train, n=175) / 55.4% (holdout, n=193) vs
model < 0 56.6% / 58.1%. -> O5 KILLED: the SBR-opener result was a timing artifact (our model agrees with where lines later went, and
SBR's "outlier" openers were often just earlier than the others). Same-moment US outliers overall: 53.1% / 56.6% ATS, CLV +0.76 pts
(75% positive); with Pinnacle on the same side 52.9% / 58.3%, CLV +0.83 (86% positive) -> that is the existing AGREE logic, nothing new.
- P1 Pinnacle dissection (descriptive, written before computing): regress Pinnacle's first->last snapshot spread move on
  (US-median - Pinnacle) and (our model - Pinnacle) at the first snapshot. Question: whom does Pinnacle follow? Train / holdout.
P1 result (Pinnacle dissection, NCAAB spreads, first -> last Odds API snapshot): Pinnacle's move = 0.46 (train, n=1,677) / 0.55
(holdout, n=783) x (US median - Pinnacle) + ~0 x (our model - Pinnacle). In college basketball Pinnacle's early line is NOT the
leader on its own: it closes about half of any gap with the US consensus (gap-closing share: Pinnacle 47-60%, US books 31-41%), and a
score model adds nothing Pinnacle doesn't already have. This is the mechanism behind AGREE (both anchors agree -> the price is
really off) and behind the failure of Pinnacle-only edges (Pinnacle moves to the US books).
- AI panel (free rein, Dec 14): Gemini Pro (search), Gemini Flash (search), Nemotron Ultra, Muse Ember all pointed the same way:
  don't out-model Pinnacle's main line; price DERIVED markets (1H spread/total, team totals, alt lines) from the full-game line, and
  measure book lag. Gemini Flash: "biggest mistake = believing Pinnacle's line is a math problem you can duplicate" (our O1/O2/K5/P1
  agree). Muse: 1H share of the total falls as |spread| grows; books use a flat split. Nemotron: predict Pinnacle's close from the
  3-min timeline. Muse + Gemini Pro: log real fills. Built: auto/h1_history.mjs (SBR 1H lines all books + ESPN half scores, free).
Derived-market hypotheses (written BEFORE the 1H data was analysed; build = 2023-24, screen = 2024-25, holdout = 2025-26 + 2026-27):
- D1 NCAAB 1H totals: fit on BUILD only: actual 1H points = a*T + b*|S| + c (T, S = full-game consensus CLOSE from SBR). Expect b < 0.
  On screen and holdout, bet the 1H total at the US book's CLOSING 1H line when our fair 1H total differs by >= 1.5 pts (best of
  DK/FD/Fanatics, -125 or better). Pass = win rate > 52.4% and ROI > 0 in BOTH splits. Variants: thresholds 1.5 and 2.5.
- D2 NCAAB 1H spreads: fair 1H spread = k*S + m (fit on build). Bet when the US closing 1H spread differs from fair by >= 1 pt. Same pass rule.
- D3 NBA versions of D1/D2 (1H = Q1+Q2), same splits and rules. Total variants today for D: 2 + 2 + 4 = 8.
- A1 alt-line kill-check (written before the data; 10 research credits): at DraftKings and FanDuel, alternate spreads are priced with
  MORE hold the further they are from the main line: buying 3+ pts (fair win prob >= ~65%) costs >= 2% more EV than the main line,
  measured against Pinnacle's no-vig main line + a normal margin model (sd 11 NCAAB / 12 NBA). If FALSE (alts as fair as the main
  line), "convert an AGREE bet into a safer alt leg" (Muse/Gemini idea; higher win rate at similar EV) gets a paper test.
A1 result (5 games, 10 credits, DK + FD, 680 alt prices; EV vs Pinnacle no-vig main line with EMPIRICAL margin distributions from
18,883 NCAAB / 6,973 NBA games with similar closing spreads): main line EV -4.6% (NCAAB) / -4.7% (NBA); buying 1-3 pts -4.6% / -3.5%;
buying 4-6 pts -5.1% / -3.0%; buying 7+ -3.0% / -2.9%; SELLING points is far worse (-9% to -22%). (A normal model said the same,
more strongly.) -> Hypothesis FALSE: at DK/FD, bought points cost about the same hold as the main line. So an AGREE edge may carry
into a safer alt leg (higher win rate, similar EV%) -> candidate paper test, pending AI critiques. Caveat: 5 games, one moment.
A1 critiques: Gemini Pro ("5 games is useless; alt hold usually large; check with a push chart, halt API spending"), Nemotron
("calibrate against Pinnacle's OWN alt ladder first"), Muse ("price-test, don't outcome-test: log the alt ladder at alert time;
kill if median bought-rung edge < 1% while the main edge >= 2%"). Follow-up, model-free (Pinnacle's own alt no-vig at the same line,
same 5 games): DK/FD bought 1-3 pts NBA -3.7% vs main -4.7% (n=19 vs 18); NCAAB -6.3% vs -4.6% (n=3 vs 8). Pinnacle's own alt hold
~3.3% NBA / 4.4% NCAAB, flat with distance. -> NBA alts look no worse than the main line; NCAAB maybe ~1.5% worse (tiny n).
DECISION: PAPER TEST "alt-line carry-over" (auto/alt_test.mjs, alt-test.yml, alt_ledger.json; <= 6 credits/day; never alerts):
on each AGREE pick (spread/total, NCAAB/NBA) log the book's alt ladder + Pinnacle's own ladder; pre-registered kill rule = Muse's
(after 20 picks). Verified offline with a mocked Odds API response built from today's real ladder (scan + grade correct).
- D4 (added before any 1H data was analysed): D1/D2 at the OPENING 1H line, with the fair 1H line derived from the full-game consensus
  OPEN (same fitted coefficients from build-season closes). Same pass rule. 2 variants (total 1.5, spread 1.0). NCAAB only.
  Note for NBA (D3): SBR full-game NBA lines only exist from Oct 2024, so NBA build = 2024-25, screen = 2025-26, holdout = 2026-27.
D results (scripts research/ownline/test_d.py + checks):
- DATA ARTIFACT FOUND FIRST: SBR's historical 1H "current" line is an IN-GAME line for older seasons (correlation with the actual
  1H total 0.86-0.91 in 2023-24/2024-25, 0.58 in 2025-26, 0.33-0.44 in 2026-27 = pregame). So D1-D3 at the close are only valid on
  2026-27; SBR 1H OPENING lines look pregame in every season (corr ~0.39). Never use SBR historical 1H "current" lines as closes.
- Fit (build 2023-24, actual 1H vs full-game consensus close): NCAAB 1H total = 0.496*T + 0.116*|S| - 4.3 (the 1H share RISES with
  |spread|: 46.7% in close games -> 48.2% in blowouts; Muse expected the opposite); 1H spread = 0.594*S + 0.3.
- Books already price this: 2026-27 DK 1H total = 0.495*T + 0.040*|S| - 3.8 vs actual 0.513*T + 0.044*|S| - 7.1; DK 1H spread
  0.557*S vs actual 0.552*S. No flat-split laziness in college hoops.
- D1 NCAAB 1H totals (2026-27 valid closes): 48.1% (th1.5, 345 games) / 51.9% (th2.5, 108) -> FAIL. D2 NCAAB 1H spreads: 51.6%
  (279 games) -> FAIL. D4 at the OPEN: spreads 54.8% build / 51.1% screen / 52.1% holdout; totals 54.1% / 49.7% / 53.0% -> FAIL.
- D3 NBA 1H totals 2026-27: 55.1% (331 games) but it is seasonal drift, not skill: all 2026-27 NBA 1H unders won 54% and our
  "over" bets went 51.2% -> FAIL / no evidence. (NBA screen season unusable: in-game lines.)
Day tally (this session): O1-O5, K5, P1, A1, D1-D4 = ~25 looks; 0 new bettable edges; 1 paper test (alt carry-over).
Scoreboard of idea KINDS so far: situational angles 0 for ~50; own score model 0 for 5; derived-market pricing 0 for 4 (books
consistent); timing/latency: real but already captured by AGREE; structural "both anchors agree" (AGREE) remains the only winner.

## 2026-12-15 (daily run, 04:55 ET) — execution timing + multi-book AGREE
Running tally before today: ~79 looks (X, Y, O, K, P, A, D families). Hypotheses below written BEFORE computing.
- Z1 GAP LIFETIME (tick data, Dec 14-15, test-only collector, 0 credits): an AGREE-size gap (US book price >= 2% over Pinnacle no-vig at
  the same moment AND >= 1% over the other US books' median; NCAAB/NBA/NHL spreads, totals, MLs; lines translated as in hb.py) at
  DK/FD/Fanatics lasts a MEDIAN of < 15 minutes (3-min grid), i.e. about as long as the user's median alert-to-bet delay (~13-16 min on
  the 6 real bets that have a placed time). Descriptive (1.5 days of ticks); no betting decision from it; first proper read ~Dec 28.
  Also: the cost of the delay on real bets = Pinnacle-based EV at alert vs at the placed time (where ticks cover it).
- Z3 MULTI-BOOK AGREE (hist_cands, Odds API snapshots; train Jan-Mar 2026, holdout Nov-Dec 2026): when 2+ target books qualify for AGREE
  on the same game/market/side in the same snapshot, the edge is less real (Pinnacle tends to move toward the US books, Dec 14 finding)
  -> CLV vs Pinnacle close and ROI are LOWER than when exactly 1 book qualifies. Pass = lower CLV in both train and holdout AND the
  1-book group's ROI higher in both. One variant. If it holds: informative only (a filter would cut volume; needs his yes anyway).
- Z4 KILL-CHECK (5 credits): the alt paper test logged 0 rungs on both FanDuel picks. Hypothesis: the Odds API exposes no
  alternate_spreads/alternate_totals for FanDuel NCAAB (so the test can only use DK/Fanatics there), not a parsing bug.
- Z5 SPREAD -> MONEYLINE CARRY-OVER (hist_cands; written before computing): when an AGREE bet is a FAVORITE spread (NCAAB, -1 to -9.5),
  the same book's moneyline on the same team in the same snapshot also has EV >= +1% vs Pinnacle's no-vig ML in >= 50% of cases (US books
  derive the ML from the spread, so the mispricing should carry). If true, the favorite ML is a higher-win-rate version of the same bet
  ("win more often" lever) -> compare win rate, ROI and CLV of the ML vs the spread on the same games, train and holdout. 1 variant.
- Z6 ZERO-CROSSING TRANSLATION (found while doing Z5; hypothesis written before the empirical check): basketball games cannot end
  tied, so translating a spread across 0 with a constant slope (0.033/pt NCAAB, 0.030 NBA; used by hb.py AND the live scanner's
  pinFair/consensus) overstates the cover-probability change. Pass = empirical gain for -1.5 -> +0.5 < 4% (slope says 6.6%).
### Results (2026-12-15) — scripts research/strategy_tests/t_multibook.py, t_spread_ml.py, t_zero_cross.py, t_zero_calib.py, research/model_study/gap_life.py
- Z4 (5 credits): CONFIRMED. Odds API event markets for 4 NCAAB games: FanDuel and Fanatics list only h2h/spreads/totals (no alternates);
  DraftKings and Pinnacle list alternates; NBA all three. Alt test now skips FD/Fanatics NCAAB picks and polls every 3 min.
- Z3 multi-book AGREE: too rare to test. Only 16 of 423 AGREE bets had 2+ books qualifying at once. Train: CLV +0.8% (n=15) vs +3.2%
  (n=272), direction as predicted but n=15; holdout n=1. ROI went the other way. -> NO EVIDENCE; irrelevant in practice (4% of bets).
- Z5 spread -> ML carry-over: UNTESTABLE. AGREE favorite spreads (-1..-9.5) are only 9 of 106 AGREE spreads; the ML qualified in 1.
  Reason found: 64% of AGREE spreads sit at +0.5/0/+1 vs a Pinnacle line of -1/-1.5 -> led to Z6.
- Z6 PASS (it is a bug, not an edge): 48,557 NCAAB games (closing |S| <= 2.5, n=9,810): -1.5 -> +0.5 gains 2.6% (slope 6.6%);
  -1 -> +1 2.7% (6.6%); -0.5 -> +0.5 0.0% (3.3%); away from zero the slope is fine (-2.5 -> -0.5: 6.5% vs 6.6%). NBA: 3.2% vs 6.0%.
  Out-of-sample calibration (fit 2019-23, test 2024-27, translations touching zero): mean abs error slope 3.3 pts of probability,
  "trim" (no credit inside (-0.5, +0.5)) 1.1, empirical pmf 0.9 -> trim fixes ~3/4 of the error with one line of code.
  Backtest impact: 68 of 106 AGREE spreads crossed zero; with trim 66 fall below 2% (mean corrected EV -1.4%). Their realized results
  37-29 ROI +6.8% (SE ~12%; train -1.1% n=50, holdout +31% n=16) = consistent with ~0 edge. Recorded CLV on such picks is inflated by
  the same translation. Live examples Dec 13-14: Charleston +1 (Fanatics, agree, pin_ev 8.9%) and NC State +1 (Fanatics, agree,
  pin_ev 5.8%) vs books at -1.5; both were blocked by other checks (2.5-pt line gap / not offered), so no money lost yet.
  -> PROPOSAL to the user (live-rule change): apply the trim in pinFair() and the consensus translation for NCAAB/NBA spreads.
- Z1 gap lifetime (tool built, 0 credits): 1.5 days of ticks -> 5 distinct AGREE-size gaps at DK/FD/Fanatics (after merging SBR
  flicker); median life 3 min, 4 of 5 closed within 15 min, 2 closed by the book moving, 2 by book + Pinnacle; mean CLV of the first
  price +5% (but see Z6: translation may inflate). Hypothesis "median < 15 min" consistent but n=5 -> NOT ESTABLISHED; re-read ~Dec 28.
  Charleston/Belmont example: DK Over 151.5 alerted 20:12 UTC with Pinnacle 153; Pinnacle moved to 152 at 20:18 (6 min later); bet
  placed 21:24 (72 min); ended +EV at Pinnacle's close anyway.
- Placement delays (bet_checks.json, 6 real bets with a placed time): 0.4, 12, 13, 16, 30, 72 min after the alert (median ~14 min).
- AI critiques: Gemini Pro (trim right; use a discrete pmf; claimed alt vig 6-10% = contradicted by our A1 data; "13-min delay is
  fatal" = check executed CLV, which is +3.2% n=7 so far); Muse Ember (pushes at integer lines need a push-aware pmf; realized ROI
  can't validate either way; ran its suggested out-of-sample calibration -> trim/empirical win clearly; log executable price at the
  user's attempt). Gemma rate-limited; Flint timed out.
Day tally: Z1, Z3, Z4, Z5, Z6 (+3 translation variants) ~= 8 looks. Running total ~87. New bettable edges: 0. Bugs found: 1 (Z6).

## 2026-12-18 (deep session, user-requested after the Dec 16-18 pause)
Running tally before today: ~87 looks. Hypotheses written BEFORE computing.
- Z7 WHO MOVED FIRST (Pinnacle ticks Dec 14 16:00Z - Dec 18, 0 credits): at each logged pick (ev AGREE, ev shadow, pin-led; pass = control),
  pin_static = minutes since Pinnacle last changed that game/market (line or price) before logged_at. Hypothesis: when Pinnacle has been
  STATIC >= 60 min, the gap was made by the US book moving (an informed US book leading, which Pinnacle then follows: Dec 14 finding that
  in NCAAB Pinnacle moves toward the US books 68-74% of the time) -> CLV vs Pinnacle's true close (archive, zero-band translation) is
  LOWER than when Pinnacle moved within the last 30 min (book stale). Pass = CLV(recent) - CLV(static) >= 2 pts in ev AGREE+shadow
  combined, same sign in pin-led. Variants: static cut 60 and 120 min (2). Motivation: of the 5 DK/FD AGREE alerts Dec 16-17, Pinnacle
  had been flat 1.5-5 h before 3 of them and then moved TO the book's line within minutes (Oral Roberts U157.5, Alcorn U161.5, Idaho St U147.5).
### Results (2026-12-18) — scripts research/model_study/clv_recheck.py, who_moved.py
- PROTECT 1: SportsbookReview's NCAAB/NBA/NHL boards went empty Dec 16 (scanner already switched to Action Network that day). The tick
  collector's US-book timeline had died with it (only NFL + Pinnacle + injuries recorded Dec 16-17). Fixed: collector now records the
  Action Network board every pass (verified: NCAAB 35, NBA 12, NHL 8, NFL 15 pre-game games). Collector now starts 6:45 AM ET (was 9 AM).
  Injury reports now written only on real changes across chunks (were ~16k repeated lines/day).
- PROTECT 2: ~36 graded picks (mostly Dec 16 games) kept a stale "Pinnacle close" from 9-11 h before tip (their SBR game ids vanished at
  the switch). New clv_recheck.py recomputes CLV for every graded pick from our Pinnacle archive's TRUE close with the zero-band
  translation; daily_status.py now prints AGREE CLV split verified vs not offered.
- MAIN FINDING (execution reality): AGREE-tagged picks Dec 11-18 = 45. 34 were "not offered" when the scanner re-checked them (31 Fanatics,
  from a free board later found stale): those show true-close CLV +3.9%, 87% beat the close -> phantom. The 7 really offered and
  alerted: CLV -5.0% (DK -8.5% n=3, FD -4.0% n=3, Fanatics +2.5% n=1), 2 of 7 beat the close. Availability sample of shadow picks: 9 of
  46 really offered; offered ones CLV -7.6% (n=7) vs not offered +3.8% (n=33). Pinnacle ticks around 5 DK/FD alerts: in 3 Pinnacle had
  been flat 1-5 h and then moved TO the US book's line within minutes (the US book moved first = informed). Backtest caveat: its CLV
  used the last 4x/day snapshot, not the true close, so late moves against us were invisible; its outcome ROI is still strong (FD +17%
  train n=121, +41% holdout n=23). n=7 live is small; direction is bad and the mechanism is plausible.
- Z7 who-moved-first (Pinnacle static >= 60 min vs moved <= 30 min): AGREE+shadow +3.7% (n=23) vs +3.0% (n=5); <= 2 picks at 120 min.
  INCONCLUSIVE (collector didn't cover mornings; most covered picks were phantom Fanatics). who_moved.py now also computes the US
  book's last line change from our own ticks (Action Network since Dec 18) -> "who moved last" can be judged on future alerts.
- Multi-book / other checks: none new.
- AI critiques: Gemini Pro (adverse selection + backtest close artifact; rule: pause if true-close CLV < 0 after 25 executable alerts;
  filter: skip when the US book moved more recently than Pinnacle; trust Pinnacle more near tip when limits rise). Nemotron Ultra (same
  diagnosis; wanted an immediate pause and 200 filled bets, which is too strict for our volume; flagged that API "offered" != fillable
  at size -> the user's own ticket = ground truth). Gemma 429, Flint timeout, one tool-only model 400.
Day tally: Z7 (2 cuts) + verified-vs-phantom split (1) = 3 looks. Running ~90. New edges 0; 2 protect fixes; 1 decision rule proposed.

## 2026-12-19 (daily run)
Running tally before today: ~90 looks. Hypotheses written BEFORE computing.
- R1 RESULTS BREAKDOWN (step 5b, new results_breakdown.py): executable picks (real bets + verified offered) split by sport/market/gap/
  book/price/AGREE/time; 9 candidate filters decided on the first 70% (time order) and scored on the last 30%. Pass = a filter picked on
  train beats "all" on holdout CLV with holdout n >= 30. (9 looks.)
- H1 LINE-GAP RECHECK of the Dec 10 backtest (open item from the Dec 18 line-gap decision): rebuild the Odds API history dataset with the
  Dec 15 zero-band trim; among AGREE bets (pin >= 2%, US others >= 1%) at DK/FD/Fanatics, compare gap bands 0 / 0.5-1 / 1.5 / 2+ by ROI and
  snapshot CLV, train and holdout separately. Hypothesis: the 2-pt band is no worse than 0-1.5 (so the live 2.0 guard is fine). Fail =
  2-pt band ROI below 0 in BOTH train and holdout with n >= 30 each. (1 look, 4 bands.)
- H2 MISSING-LINE TIMING (execution): of real bets, the ones flagged "line wasn't there" were attempted later after the alert than the ones
  placed. Measure minutes alert -> placed_at / missing_at (bet_checks.json). Pass = median delay of missing > placed by >= 10 min. (1 look.)
- H3 PINNACLE LIMIT AS ANCHOR QUALITY (thread 7b): graded ev-family picks with pin_limit: CLV vs Pinnacle true close is higher when the
  limit is >= the median than below it (Pinnacle's number is firmer). Compare within executable picks and within all. Pass = >= 2 pts
  difference in the executable group with n >= 30 per half. (2 looks.)
- H4 (asked by all 3 AIs today) IS PINNACLE THE RIGHT ANCHOR IN NCAAB? Odds API history snapshots (train Jan-Mar 2026, holdout
  Nov 18-Dec 11 2026): one row per game x market at its first snapshot, both books translated to the same line (zero-band trim).
  Where |Pinnacle no-vig - US-others median| >= 2 pts, compare log loss on the actual result: Pinnacle vs US median vs 50/50 midpoint.
  Hypothesis: Pinnacle has the lower log loss on holdout. Fail = US median or midpoint lower on BOTH train and holdout. (1 look + the
  fitted blend weight, 2 looks.) Note Dec 13 Benter blend (all rows, not the disagreement subset) found almost no gain.
### Results (2026-12-19) — scripts results_breakdown.py (new), hb.py (TRIM flag, default on), gap_life.py, latency_map.py
- R1 FAIL (nothing beats the current rule). Executable graded picks = 94 (14 real bets, 80 verified offered, mostly Caesars/BetRivers test
  books). Every split is n < 30 except NCAAB / totals / gap 0-1 / Caesars / midday; none of those differs from "all" beyond noise. Holdout
  (train 59 to Dec 17, holdout 26): the filters picked on train (morning only, MLs only, drop DK/FD, gap < 2, NCAAB only) did not beat "all"
  on holdout (morning -1.2% vs +2.2%, MLs -1.9%); holdout n < 30 for all -> too few to judge. No proposal.
- H1 INCONCLUSIVE: with the zero-band trim, AGREE spreads/totals at DK/FD/Fanatics in the backtest are only 24 train / 22 holdout bets
  (most of the old AGREE spread edge was the translation bug); bands have 6-9 bets each -> cannot recheck the Dec 10 "1-2 pt gap" claim.
  AGREE at the 3 books is now mostly moneylines: train 115 bets +13.4% ROI ±21.8, holdout 9. Live guard 2.0 stays.
- H2 FAIL as stated (missing-line attempts were not later: median 16 min vs 23 min placed), BUT tick timelines show why: on 3 of 4
  FanDuel misses with tick coverage the line moved 8, 9 and 15 min after the alert (toward Pinnacle). It's speed vs a fast close.
- Gap life (planned for ~Dec 28, read early because n reached 30): AGREE-size gaps at DK/FD/Fanatics, n=30: median life 11 min; still open
  after 3 min 80%, 9 min 63%, 15 min 43%, 30 min 23%; closed by the book moving 14, Pinnacle 6, both 6. Dec 15 hypothesis "median < 15
  min" holds (n=30). Placement delay median ~16-23 min -> about half the gaps are gone by the time a bet is attempted.
- Latency map (first look, 5 days, 569 games, AN/SBR ticks): after a Pinnacle move >= 0.5 pt, US books follow within 60 min only
  15-25% of the time; 55-70% never follow before tip (NCAAB). US books are not "slow followers" of Pinnacle in college basketball.
- H3 FAIL: Pinnacle limit >= median does NOT go with better CLV (executable: hi +0.2% n=35 vs lo +1.6% n=21; all: +1.3% vs +2.3%).
- H4 FAIL for Pinnacle (AIs' question): when Pinnacle and the US median disagree by >= 2 pts at the first snapshot (NCAAB), the US median
  predicts results better: log loss train 0.6896 vs Pinnacle 0.6919 (n=437, CI of diff -0.003..+0.007, not sig), holdout 0.6912 vs
  0.7096 (n=38, CI +0.004..+0.032). Best blend weight on Pinnacle = 0 in both. Spreads were the exception on train (Pinnacle better,
  n=107). Consistent with Pinnacle-led being switched off and AGREE requiring both. Check: CLV vs the US consensus close agrees with
  Pinnacle-close CLV on every group (real bets -1.4% vs -1.5%, verified +1.0% vs +0.5%, not offered +4.9% vs +5.0%) -> the judge is fine.
- AI critiques (Gemini Pro, Nemotron Ultra, Intellect-4; Gemma 429, toolcall model 400): all three said speed can't fix a negative-CLV
  set (fair: real-bet CLV -1.5% n=11), that Pinnacle may be the follower in NCAAB (H4 partly supports), and asked to log the real offered
  price at the moment of the user's attempt (we have placed/missing flags; a price-at-tap field would need an app change). Intellect-4
  correctly noted gaps' median life ~11-14 min, not "under 10".
Day tally: R1 9 + H1 1 + H2 1 + H3 2 + H4 2 = 15 looks. Running ~105. New bettable edges 0. Bugs found 0.
- S1 BET SIZING BY CONFIDENCE (user request, Dec 19 live): does bigger stake on higher-edge picks pay? Schemes: flat 1u, current (1u /
  1/2u small), quarter-Kelly 1/2-2u (approved, starts at 300 bets), 2u if edge >= 5%, tiers 1/2/1/2u (<3/3-5/>=5%). Judged on CLV-expected
  units first, realized units, worst drawdown; backtest train/holdout separate; props by FP edge tercile (cut set on first 60%).
  Results: backtest AGREE CLV rises with edge (3 books 2.1/3.9/4.2%; 7 books 2.1/3.1/3.5%, same order on holdout) but realized ROI does
  not (3 books train 5-8% edge: 37.8% win, -1.7% ROI); tiers add ~1-2u CLV-expected per 140-240 bets and ~30% more drawdown. Live
  executable (n=104): tiers -3.9u vs flat +0.9u realized, CLV-expected +1.0u vs +0.4u, drawdown 17.6-19.9u vs 15.1u. Real bets (n=16):
  every scheme CLV-expected ~0u; 2u-on-5% would have been +5.4u vs +3.1u actual (luck). Props: top-third FP edge +0.20u/bet on your
  placed props (n=18) but on the time holdout -0.01 vs -0.05 (n=20/26) -> not reliable. Quarter-Kelly at 100u bank gives mostly 1/2u.
  -> NO CHANGE NOW. Revisit when the 25-alert rule ends with CLV >= 0 and the 5%+ edge group has >= 30 verified bets with CLV >= 2 pts
  above the rest. (5 schemes x 3 data sets ~ 6 looks; running ~111.)

## 2026-12-20 (Sunday daily run) — hypotheses written BEFORE computing
- I1 STALE-FOLLOW (tick data Dec 14-19, 0 credits; reruns Y2 "stale book after Pinnacle move" because 3-min ticks replace 3-h
  snapshots). Event = sustained Pinnacle spread/total move >= 0.5 pt (latency_map.py definition), NCAAB + NBA, >= 30 min before tip.
  Bet = the side Pinnacle moved toward, at a US book whose line 6 min after the move is still its pre-move line AND is >= 0.5 pt better
  than Pinnacle's post-move line. Score vs Pinnacle's last pre-tip line: point CLV and approx EV (Pinnacle close no-vig + 3%/pt spreads,
  2.2%/pt totals; book's own price). PASS = DK+FD combined, holdout (last 30% of events by time) mean EV >= +1.5% AND >= 55% beat the
  close, n >= 30. I1b = same, but a second US book had already moved with Pinnacle by +6 min (consensus move). 2 looks (+ other books
  as context, not a test). Caveat set in advance: feed prices may not be real (Dec 14 phantom lesson) -> any pass needs a live check.
- I2 PROP CLOSES (fp_ledger close_* fields): FP "big" picks beat the closing line (line moved toward us, or same line at a better price)
  more often than they lose to it. PASS = >= 60% of non-tied rows favourable with n >= 30 non-tied. 1 look.
- I3 FOLLOW-THE-LEADER: Caesars "led" Pinnacle most often in the latency map (30-38%). Hypothesis: a sustained Caesars move >= 0.5 pt
  (NCAAB spreads/totals) that Pinnacle has NOT matched within 6 min predicts Pinnacle's close (Pinnacle's close ends >= 0.5 pt toward
  the Caesars move in >= 50% of cases, vs a base rate measured on random Pinnacle 6-min windows). Also EV of betting DK/FD still at the
  old line. PASS = toward-rate >= base + 15 pts AND DK/FD EV >= +1.5% on holdout, n >= 30. 2 looks.
### Results (2026-12-20) — scripts stale_follow.py (new), results_breakdown.py, latency_map.py, who_moved.py
- R1 re-score (162 executable, holdout n=45): no train-picked filter beats "all" (+1.4%) beyond noise. No proposal. (9 looks)
- I1 FAIL: DK+FD stale after a sustained Pinnacle move: n=531 (130 games) beat close 73%, +0.84 pt, EV -1.23% ±0.45 (train -0.32%,
  holdout -3.47% n=152). First bet per game x market x book: -1.42% (n=331). NCAAB -1.0%, NBA -1.8%; spreads -1.8%, totals -0.8%.
- I1b FAIL: with a second US book already moved: EV -2.21% (n=176; holdout -2.92% n=50).
- Context (not a test): Fanatics +1.75% (n=93, 38 games), Hard Rock +1.49% (n=100) -> killed by availability: Fanatics shadow prices
  availability-checked 1 of 49 really offered (DK 4/13, FD 20/35); Fanatics real attempts 3 of 5 missing.
- I3 FAIL: Caesars-led moves (n=801 events): Pinnacle close >= 0.5 toward 36% (train 39%, holdout 29%) vs ~29% chance (58%/2);
  DK/FD stale after Caesars EV -2.83% (n=783).
- I2 PASS (thin): FP prop closes: 21/30 non-tied favourable (big 9-0, small 7-4, untagged 5-5); train 15/21, holdout 6/9. 2 slates only
  -> no action beyond continuing the props test.
- who_moved: AGREE 'book moved last' 2 vs 'pinnacle moved last' 11 -> still below 15 each.
- AI critiques: Gemini Pro (phantom/latency, post-hoc Fanatics slice -- agreed; idea: same-book 1H lag, parked), GLM (clustering: effective
  n ~ games not bets -- valid, verdicts unchanged since all FAIL; '73% beat close is mechanical' because we select lines already better
  than Pinnacle's new number -- valid; idea: slow-book alt ladders ~ our alt_test), Liquid LFM 1.7B (misread the setup; ignored).
  Nemotron/Gemma/Intellect 400/429, Flint timeouts.
Day tally: R1 9 + I1 2 + context 1 + I2 1 + I3 2 = 15 looks. Running ~126. New bettable edges 0. Bugs 0.

## 2026-12-21 (Monday daily run) — hypotheses written BEFORE computing
- J1 PROP CALIBRATION (structural; real money goes on these): do FantasyPros projections add anything to the market price? Rows = graded
  fp_ledger props with p_market and p_model. Fit logit(win) = logit(p_market) + w*(logit(p_model) - logit(p_market)), one parameter w, on
  the first 60% by date; score log loss against the market alone (w=0) on the last 40%. PASS = holdout log loss better than market AND
  holdout flat-stake ROI > 0, n >= 40 holdout. 1 look. (Caveat set in advance: every row was SELECTED for a big FP-market gap.)
- J2 PROP CLOSES re-read (I2 follow-up; was to be re-read at 60 non-tied; report the count now, verdict only if >= 60).
- J3 MIDDLES (user prefers low variance): when DraftKings and FanDuel hang lines >= G points apart on the same NCAAB game at the same
  snapshot (oddsapi_hist), bet BOTH sides (over the low total + under the high total; same for spreads). No model or Pinnacle needed.
  EV per unit staked from actual results. Train = before 2026-11-01, holdout = Nov-Dec 2026. Variants: G = 2, 3 x spreads, totals = 4
  looks. PASS = holdout ROI >= +1.5% of total stake with n >= 30, and train ROI > 0. One pair per game x market (first snapshot).
- J4 TWO LIVE SETTINGS CHANGED Dec 20 with the user's yes (college spreads to paper; AGREE Pinnacle edge minimum 2.0 -> 2.5%): the spreads
  change was based on win-loss results, so check it against true-close CLV (executable + all). Descriptive check, 2 looks.
- J5 REAL BETS, ALL OF THEM (real_bets.json, incl. ones the scanner never logged): true-close CLV vs Pinnacle for every settled NCAAM/NBA
  game bet we can match to the Pinnacle archive. Descriptive, 1 look.
- J6 NCAAW: is there any free Pinnacle + DraftKings/FanDuel price source for women's college basketball (user has bet it 47 times)? Data check.
- J7 PINNACLE PLAYER PROPS (new, written before pricing): our code assumed 'Pinnacle has no NBA props'. A free probe today found 23 NBA points
  props and 45 NFL props on its public site ($250-500 limits). Hypothesis: DraftKings/FanDuel/Fanatics prices that beat Pinnacle's no-vig
  by >= 2% at the SAME line and moment exist in >= 5% of player-lines. Kill-check today: one same-moment comparison (<= 10 credits). If
  0-1% -> no immediate edge, but still collect (gives a sharp closing line to judge every prop bet). 1 look.
- J7b (written before pricing): when a US book's NBA points line is 1+ pt off Pinnacle's, is the off-line side >= +2% EV after translating
  Pinnacle's price (slope from the books' own different lines, normal model as cross-check)? Kill-check: one same-moment pull (3 credits).
  PASS to 'collect + paper-test proposal' = >= 10% of off-line rows at DK/FD/Fanatics with EV >= +2%. 1 look.
### Results (2026-12-21) — scripts day1221.py, middles.py, pin_props_moment.py (all new)
- R1 re-score (183 executable, holdout n=51): no train-picked filter beats "all" (+1.0%) beyond noise. No proposal from it. (9 looks)
- J1 FAIL: n=108: won 50.9%, market 51.5%, FP model 73.5%. w = -0.07 (first 60%), +0.02 (all), bootstrap 90% -0.30..+0.25. Holdout (n=44) log
  loss market 0.7018 < blend 0.7058 < model 0.8073; holdout ROI -1.2% ±23.9. FP projections deserve ~0 weight on the picks we choose.
- J2 47 of 60 non-tied: 30 our way, 17 against, 16 same (no verdict by the n >= 60 rule). BUT the moves are tiny: price taken vs the no-vig
  close (close taken <= 90 min before tip) = -2.6% ±1.6 all (n=52), -3.7% ±1.4 placed (n=36; first 70% -3.0% n=25, last 30% -5.1% n=11),
  'big' -0.5% ±4.8 (n=12). "Moved our way" was the wrong yardstick: it ignores the vig. This replaces the Dec 20 I2 'pass'.
- J3 FAIL at the kill-check. Realized: spreads holdout +2.2% ±8.9 (n=32; met the letter of the pass rule), totals -1.6% (n=56). Expected ROI with
  the middle chance from ~2,200 games: zero-crossing spreads -2.3% (72 pairs), totals -0.1% (126), normal spreads +2.5% but 8 pairs.
- J4 College spreads paused Dec 20: ev-ledger true-close CLV spreads +0.2% ±1.7 (n=45) vs totals +2.2% ±1.5 (n=57) -> direction supports the
  pause; across all 4 ledgers spreads +1.6% ±0.9 (n=149) vs totals +0.9% -> not proof. AGREE pin edge 2.0-2.5%: +2.5% ±2.6 (n=12) vs >= 2.5%:
  +1.1% ±1.5 (n=49) -> too few to judge the 2.5% minimum; nothing says the thin ones are worse.
- J5 Real NCAAM/NBA game bets matched to Pinnacle's close, unboosted: -1.5% ±3.4 (n=28; totals -0.3% n=11, sides -2.3% n=17). Loose name/day
  matching. Delaware +154 (a bet ticked 11 min AFTER tip, +45% 'CLV') is in there wrongly; without it the mean is lower (~-3%).
- J6 NCAAW: no Pinnacle league listed; Action Network had odds on 27 of 73 games Dec 20 (US books only, 0 of 49 for Dec 21 at 5 AM). Consensus-only
  prices were our weakest method -> parked.
- J7: per price 4 of 472 >= 2% (NBA+NFL, 1 pull); per best side at DK/FD/Fanatics 3 of 54 (all Josh Hart) in the 2nd pull. FAIL as an edge.
  J7b FAIL: off-line rows 0 of 15 >= 2% (book-slope translation; 1 of 15 with the steeper normal model). Per-point slope in books' own lines
  0.040 vs normal model 0.065 (n=21) -> the normal model overstates half-point value.
- AIs: Gemini Pro + Gemini Flash (one lab; OpenRouter free models all 400/429/timeout). Both agree with A, B, D. Both doubt Pinnacle as the prop judge
  (low limits; US books take more volume) -> valid, now a pre-registered test. Both suggest testing FP on ALL players, not only big gaps -> queued.
  Flash's break-even for a middle (8.7%) is wrong (4.8% at -110/-110). Idea: teammate props right after a late scratch -> needs speed we lack
  (median 16-23 min from alert to bet); parked.
Day tally: R1 9 + J1 1 + J2 1 + J3 4 + J4 2 + J5 1 + J7 2 = 20 looks. Running ~146. New bettable edges 0. Bugs fixed 3 (test/reporting only).
- J8 ALL-PLAYERS FP TEST (written before pulling results; both AIs' question): every NBA player-prop line shown in fp_today.json (git history, Dec 13-20),
  not only big gaps. One row per player x market x day (last version before tip; Over side). Fit w as in J1 on the first 60% of days, score the
  last 40%. PASS = blend log loss < market on holdout AND w's 90% interval (bootstrap by game) above 0. Also report win rate minus market by
  gap size (|gap| < 10%, 10-20%, 20%+). 2 looks.
### J8 result (2026-12-21) — script fp_all_players.py
- FAIL as pre-registered: every prop kept in fp_today.json history (675 graded, 59 games; the file keeps the FP-favoured side, so not truly 'all players').
  w train +0.27, holdout log loss market 0.6999 < blend 0.7086; w 90% -0.03..+0.28. (First extraction dropped the Under side by mistake; rescored.)
- Nuance, not a result: the FP side won 3.6 pts more often than the market said (by-game 90% +0.6..+7.4; train +4.3, holdout +2.9 with an interval
  that includes 0); ~+2.3 is needed to cover the vig. By gap: 10-20% +7.9 ±7.1 (n=132), 20-35% +4.1 ±4.3 (n=368), 35%+ (the kind he bets most)
  +0.6 ±7.3 (n=124). Post-hoc -> needs fresh days: PRE-REGISTERED re-test on Dec 21+ games only, gap 10-35%, PASS = FP side minus market >= +3 pts
  with the by-game 90% interval above 0 at n >= 400. J8 = 2 looks -> day 22, running ~148.

## Dec 21, 2026 (night): N2 hypothesis, written before any data
After a 24+ minute NBA player is newly ruled OUT, DraftKings/FanDuel/Fanatics teammate props stay behind other books long enough to bet. Primary rule R3 (Over
at our book when another book's line is 1+ higher at first look), secondary R2 (2%+ better than the median of 3+ books, same line). Measured by ev15 (our
price vs the market ~15 min later). Dead if mean R3 ev15 <= +1% after 20 events. 2 variants counted (tally ~150).

## Dec 21, 2026 (night): S1 season-long BET NOW backtest, rules written BEFORE any season prices were scored
Data: OddsPapi price history (DK, FD, Fanatics, MGM, Caesars, BetRivers, Pinnacle), FantasyPros past daily projections, ESPN box scores. auto/season_props.mjs.
- S1a PRIMARY: the live rule as is (line 3+, 35%+ model edge at DK/FD/Fanatics, 20%+ gap, 20+ min, 4+ books), first qualifying look from 10 h to 30 min before tip, one bet per
  player+stat+side, games Oct 20 - Dec 12 only (Dec 13+ was already used to pick the rule). PASS = ROI 90% interval by game above 0. FAIL = ROI <= 0 or fewer wins than break-even.
- S1b: same with our price within 2% / 5% / 7% of the market's fair price. S1c: does the projection add anything to the market price (blend weight w, log loss)?
- S1d: price-only rule, no projections: our price 2%+ better than the no-vig median of 3+ other books at the same line and time, and 2%+ better than Pinnacle.
- S1e: which prop judge is sharper at the close, Pinnacle or the US median (log loss)?
- Any new rule found here must be confirmed on Jan-Apr 2026 (untouched) before it is proposed. Caveats: projections may include late updates (80% matched our saved copies);
  history shows posted prices, not whether a bet would be accepted. 7 looks counted (tally ~157).

## 2026-12-21 (user-requested): CONFERENCE SPECIALIST - which conference is softest for our own line?
Written BEFORE computing. Data: own_ncaab.pkl (walk-forward ratings), DK/ESPN BET open+close, conference games only, nobs >= 3.
Conferences = connected components of ESPN conf games per season. SELECT on 2023-24 + 2024-25; HOLDOUT = 2025-26 (never used by conference).
- CS1 pick rule: conference with the highest select-sample ATS at the OPEN betting our side when |own - open| >= 2 (spreads), shrunk
  toward the all-conference mean (beta-binomial, prior n=300), requiring >= 100 bets and mean CLV > 0 in both select seasons.
- CS2 same for totals, |own_t - open_t| >= 3.
- CS3 persistence: rank correlation across conferences of ATS and CLV, select vs holdout. If ATS rank corr ~0, "soft conference by past
  record" is noise and the choice must rest on line movement (CLV) + practicality instead.
- Pass for real money: NOT decided here. Whatever is chosen is a paper test. ~62 looks (31 conf x 2 markets): expect several to "win" by luck.
RESULT (Dec 21): CS1/CS2 as written picked nothing that held up: no conference passes (select ATS vs holdout ATS rank corr -0.05 spreads,
-0.20 totals; spread of ATS across conferences = 1.0-1.07x pure noise). Overall 49.8% on 8,555 bets at the open. So past ATS by conference
is luck and the choice rests on line movement + practicality, as pre-stated in CS3. CLV > 0 in all 6 season x market cells: Big West, CUSA,
NEC, MEAC, Big Sky, WCC, Patriot, America East (8 of 31; CLV itself persists only weakly, rank corr +0.36 / -0.10).
CHOICE: BIG WEST = 146-119 (55.1%), CLV + in 6 of 6; but P(at least one conference does this well by luck) = 82%.
Caveat: 2026-27 membership changed (out Hawaii, UC Davis; in Cal Baptist, Utah Valley, Sacramento State), so 3 of 12 teams have no
Big West history here. PAPER ONLY. Scripts: research/ownline/conf_specialist.py, bigwest_now.py.
UPDATE (Dec 21, user asked for Eastern-time games that finish before bed): choice switched from Big West (21% tip by 7:30 PM ET) to ASUN
(92% tip by 7:30 PM ET; 159-129 = 55.2% spreads+totals at the open; spreads CLV +0.40 and + in all 3 seasons; totals CLV NEGATIVE -0.47).
Post-hoc choice, same luck caveat (82%+). 2026-27 ASUN is only 8 teams, so ~45 picks a season: judge on CLV, not record. PAPER ONLY.
CORRECTION (Dec 21, same night): ASUN choice withdrawn. Only 7 of its old teams remain and games among them were 41-51 (-13.7u); its record came
from departed teams (conf_current.py). Re-run on 2026-27 members, Eastern leagues with CLV > 0 in all 6 cells and 80%+ early tips: CUSA (82-73,
+1.5u), MEAC (93-87, -2.5u), Patriot (125-135), America East (79-99). None is a proven edge. NEW CHOICE: MEAC = judgment call: same 8 teams all
seasons, CLV + in 6 of 6, 87% tip by 7:30 PM ET, and local teams (Morgan St, Coppin St, UMES, Howard) where the user can get information
first-hand. Runner-up CUSA. PAPER ONLY; judge on CLV (about 60 league games a season is too few to judge by record).

## 2026-12-21 night (user-requested): FIND A SYSTEM FOR REAL BETS TOMORROW. Written BEFORE computing.
User: 3 books only (DK/FD/Fanatics), can bet within 5 min, bankroll < $500, prefers winning often, up to 4,000 extra credits.
- F1 favorite-longshot: moneyline favorites at DK's price (ESPN data), by price bucket (-200/-300/-500/-1000/-2000), NCAAB/NBA/NHL/NFL/CFB, open and
  close. Train = seasons before 2025-26, holdout = 2025-26 on. PASS = ROI > 0 in train AND holdout with train 90% interval above 0.
- F2 same buckets with the best of DK/FD/Fanatics at one moment (Odds API snapshots on disk).
- X1 (credits) AGREE as the scanner runs it (Pinnacle no-vig +2.5%, US median +1%; moneylines and totals; no spreads), on NEW days of 2024-25 never
  used before, price must STILL be there 5 minutes later. Judge = CLV vs Pinnacle's last pre-tip snapshot + results. PASS = mean CLV > 0 with
  the 90% interval above 0. FAIL otherwise -> stays paused.
F1 FAIL (favorites lose 1-7% in nearly every bucket, 5 sports). F2: only NCAAB -2000 and shorter is >= 0 in both halves, at ~+1% (15c per $20) -> useless.
X1/X2 design (before pulling): folder oddsapi_h5m. NCAAB h2h+totals, 28 days Jan 4-Mar 8 2025, ET 10:00, 10:06, 16:00, 16:06, 18:48. NHL h2h, ~32 days
Jan-Mar 2025, ET 11:00, 11:06, 17:00, 17:06, 18:48. Signal at the first of a pair; bet at the SECOND snapshot only if same book has the same line at a
price no worse, Pinnacle's latest price still gives +2.5% (live re-check rule). First qualifying sighting per game/market/side. Close = last pre-tip snapshot.
X2 = same rule on NHL moneylines. Same pass rule as X1.
X1 RESULT: primary 22 bets, +14.5% ROI (+-52), CLV +1.96% +-1.59 (n=17) = formal pass BUT not trusted: same rule at 4 other books 68 bets -35%; CLV is
-1.2% with power no-vig (the picks are moneyline underdogs, where proportional no-vig flatters the price); <1 bet/day. X2: 0 qualifying NHL bets in 30 days.
Next (written before computing):
- C1 which no-vig is right for college moneylines: Pinnacle's last pre-tip price vs results, log loss + calibration by bucket, all snapshots on disk.
- B1 PROFIT BOOSTS as a system. For each day and each of the 3 books: rank that book's prices by EV vs Pinnacle's fair price, using the LOWER of
  proportional and power no-vig, take the best 1 (single), 2 and 3 (parlay, different games). Odds per leg -250..+200, US-median EV >= -4%, price still there 5 min later
  (h5m days). Apply 0/20/25/30/50% profit boosts. PASS = boosted ROI > 0 in both data sets (Jan-Dec 2026 snapshots; Jan-Mar 2025) and expected EV > 0.
C1: power no-vig fits college underdogs (20-30% bucket: actual 23.9%, power 23.6%, proportional 25.2%; n=1,013). Scanner uses proportional -> underdog edges inflated ~5%.
B1 PASS: singles 423 bets/106 days, unboosted ROI -0.4% (fair), 30% boost +14.1% vs expected +14.5%; positive in both data sets.
B2 (written before computing): same for NBA PLAYER PROPS (his usual boost type), Oct 20 - Dec 2026 archive. Per day and book, 1-6 h before tip, main
line per player/stat, 4+ US books, judge = LOWER of US-median no-vig and Pinnacle no-vig (when posted), price -200..+150, minimum listed line 3 for
points/reb/ast. Best 1 single. Also 'win-often' variant -200..-140. PASS = 30%-boosted ROI > 0 in both halves of the season. DNP = void.
B2 RESULT: best single = FAIL (30% boost: -11.3% first half, +16.9% second). WIN-OFTEN variant (-200..-140) = PASS: props 174 bets 61.5% win, +13.2% +-12 (exp +9.6%),
+3.8% / +22.6% by half; game moneylines 365 bets 60.5% win, +8.0% +-8.7 (exp +8.6%). Unboosted: -3.0% games, +1.2% props -> boost is the whole edge.
BUILT: auto/boost_board.mjs + boost-board.yml -> boost_board.json (0 credits), app v10.22.0 Bonuses tab. Not modelled: boost terms (min odds, SGP-only, stake caps).
Bankroll sim ($25 x 120 boosts at 30%): expected +$281, 5-95% -$110..+$657. $5,000 in 2 months from < $500 is NOT realistic with this.
CREDITS: 3,990 spent on X1/X2 -> 4,357 left, floor 3,000 now enforced in ev_scan (was 40). Pace to the ~Jan 13 reset = ~60/day.
PROPOSAL (needs user's yes): switch scanner moneyline no-vig from proportional to power (or the lower of the two) before AGREE alerts ever resume.

## Dec 21, 2026 (11 PM): S1 season backtest result (363 games Oct 20 - Dec 12, OddsPapi history)
- S1a PRIMARY, live BET NOW rule: 544-495 (52.4%), +12.1u on 1,039 bets, ROI +1.2%, by-game 90% [-3.7,+6.2] -> NOT A PASS (interval includes 0), not a clear fail either.
- Value vs the US books' no-vig price just before tip, same line (n=845): -3.2% [-3.5,-2.9]; market moved to our side only +0.34 pts vs ~4% paid. Closing prices say no edge.
- S1b: within 2% 75-69 +3.3% [-9,+16], close value -0.6% [-1.3,+0.1]; within 5% 380-325 +4.8% [-1.3,+10.7], close value -2.6%; within 7% +1.6% [-3.5,+6.6].
- S1c: blend weight on projections +0.08, log loss 0.6851 vs 0.6853 market alone (model alone 0.7122): projections add almost nothing.
- S1d price-only rule: 241-283, -0.9% [-8.7,+6.4] (n=524), Pinnacle EV claimed +4.7% -> FAIL.
- S1e: Pinnacle 0.6874 vs US median 0.6873 log loss (n=8,289), diff [-0.0005,+0.0007] -> equally sharp. Answers the pre-registered judge question.
- Hindsight risk: projections are each day's FINAL version; bets 6-10 h out +4.9%, 1-6 h out about -11%, <1 h +26.9% (n=52): no stable pattern. Post-hoc cuts, not rules.

### S2 confirmation, frozen BEFORE any Jan-Apr data was collected (Dec 21, 11 PM)
Games Jan 5 - Apr 12 2026 (FantasyPros season 2025), same script, no changes. Two looks only: S1a as is, and S1a with price within 5%. PASS = 90% by-game ROI interval above 0 AND value
vs same-line close not below -1%. Otherwise the projection rule is closed for good. (Tally ~159.)

### S5 price-only prop search (written Dec 21, 11:58 PM, before computing)
Hypothesis: DK/FD/Fanatics NBA props that are off the other books' prices OR lines (fair value from the other books' implied averages, moved to our line) are +EV when bet at that moment.
EXPLORE on Oct 20 - Nov 21, CHECK on Nov 22 - Dec 12, CONFIRM once on Jan 5 - Apr 12 (untouched). Grid: min edge 2/3/5/8%, same line vs different line, book, stat, side, hours to tip,
reference = all others / Pinnacle / each single book. Every cell counts as a look. A cell goes to CONFIRM only if n >= 100, ROI > 0 in BOTH explore and check, and value vs the
same-line close > 0. At most 3 cells may be taken to CONFIRM.

S5 result on Oct 20 - Dec 12 (38 looks; tally ~197). FROZEN for the one-shot CONFIRM on Jan 5 - Apr 12 (Dec 22, 12:10 AM, before any of those games were scored). Bet = first snapshot
10 h to 30 min before tip, our book's main line, price 1.40-4.00, 3+ other books, fair = median implied average of the other books moved to our line (price_search.py unchanged).
- C2 PRIMARY: edge 5%+ (explore+check n=976, ROI +8.7% [+4.0,+13.4], vs close +5.1%).  C1: same and our line 1+ better than the median (n=606, +9.5% [+3.8,+15.4], +6.1%).
- C3: edge 8%+ (n=316, +14.7% [+5.8,+23.4], +10.1%).
PASS = C2 ROI 90% by-game interval above 0 and vs close > +2%. Then S6: minute-by-minute replay (how long the price lasted; bet 1/3/5/10 min after it appears).

S5 CONFIRM VOID (Dec 22, 12:50 AM): Jan-Apr "passed" (+22%, claims of 50%) only because the vendor files other FanDuel markets under points/rebounds (Brunson points 45.5 beside 26.5); without
FanDuel, Fanatics was -13.0% (n=120). Coverage there is also thin (DraftKings in 48 of 703 games). Not evidence either way. Filter added, chosen without looking at results: drop a book when its
own lines contradict each other (higher line, equal or better Over chance). NEW one-shot holdout, frozen now: Dec 13-20 (all 7 books, never scored for S5), rule C2 unchanged + filter.

S5 HOLDOUT Dec 13-20 (filtered C2): n=153, +4.0% [-4.5,+13.8], vs close +7.5% -> not a pass alone. S6 FIRST LOOK (48 games, 2026-12-02 - Dec 12): prices gone within 1 min +16.2% (n=191); still up
after 1 min +0.5% (n=258), after 3 min -8.3% (n=198), after 30 min -22.1% (n=111). The S5 profit is prices nobody can bet. Final read when the job ends.
S7 (hypothesis from that look, frozen 1:00 AM; test ONLY on gap games before 2026-12-02, not yet downloaded): a book that keeps an off-market prop line (5%+ "edge") up for 30+ minutes is right and
the others are wrong. Bet the OPPOSITE side at that book 30 min after it appears (price = fair two-way at 6.5% hold). PASS = ROI 90% by-game interval above 0. One look.

S3 college AGREE replay, frozen Dec 22 1:05 AM before any college history was scored. Games Nov 2 - Dec 20 2026 with a Pinnacle line (random half first, by fixture id), minute by minute from 12 h
to 10 min before tip, 7 AM - 11:45 PM ET only. Rule = live rule: DK/FD/Fanatics main line, 3+ other US books, median of the others >= 1%, Pinnacle no-vig >= 2.5% (moved .033/pt spreads, .026/pt
totals, max 3 pts), our line <= 2 pts off the others' median, EV <= 25%. One bet per game+market+side, taken 3 min after it appears if the line and price (within 3 cents) are still up.
PRIMARY: totals + moneylines, value vs Pinnacle's last pre-tip price. PASS = by-game 90% interval above 0 and ROI > 0. Then restart is proposed. Secondary: spreads; delays 0/1/5/10 min; each book.

S6 FINAL (254 games Nov 1 - Dec 12, minute by minute): 5%+ gaps: at once +4.1% [+1.2,+6.8] n=3,014; still up after 1 min +0.8% (n=1,993), 3 min -2.0% [-5.6,+1.6] (n=1,499), 10 min -3.3%.
Gone within 1 min: +6.9% (n=1,770). -> S5 as a phone-alert strategy FAILS: the profit sits in prices that last under a minute. S7 (bet with the stubborn book): -12.5% [-18.4,-6.5] n=545 -> FAIL.
S8, frozen Dec 22 1:32 AM (picked out of ~12 cuts of S6: 8%+ at first, alive 3 min = +9.1% [+1.5,+16.5] n=380): edge 8%+ when it appears, same line and price (3 cents) still up 3 min later AND
edge still 5%+ then. Holdout = replay games NOT yet downloaded: Oct 20-31 and Dec 13-20 (~140 games; seen before only as coarse snapshots). PASS = ROI 90% interval above 0. FAIL if ROI <= 0. Tally ~215.

S4 injury speed, frozen Dec 22 1:35 AM before any injury data was joined: from archived NBA 15-minute reports take each player's first change to Out on game day (24+ projected minutes, 30 min - 10 h before
his tip). Using the S6 episodes (edge 5%+, same line and price up 3 min later), compare those on his TEAMMATES that start within 60 min after the report with all others. PASS = teammate group n >= 100 and ROI
90% interval above 0. Also report how long those prices last.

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
S3 reading rule (Dec 22, 2:10 AM, before any result): read ONCE, when the job ends or at 6:15 AM ET, whichever is first, on every game downloaded by then (fixed random order, so any cut is a fair sample).

S9 two-book prop arbs/middles (frozen Dec 22, 3:25 AM, before computing): Over at one of DK/FD/Fanatics at line L1 + Under at another at line L2 >= L1 with 1/over + 1/under < 1 (locked profit, middle if L2 > L1).
Snapshots Oct 20 - Dec 20 (424 games, 12 h to 15 min before tip, contradictory-line filter on). Report how many per day, average locked %, how many are still there at the next snapshot. Worth proposing only
if locked profit >= 1%, still there at the next snapshot, happens >= 3 times a week. Also near-arbs (cost <= 1%) with L2 > L1: real ROI from results.

## 2026-12-22 daily run (4:55 AM). Written BEFORE computing. 0 Odds API credits planned (credit pace ~65/day).
- D22a POWER NO-VIG on the live ev_ledger moneyline picks (C1 follow-up, a math check, not a fitted rule): re-price every graded DK/FD/Fanatics ML pick with
  Pinnacle's power no-vig at log time. Hypothesis: picks that fall below the 2.5% Pinnacle cut under power no-vig have lower true-close CLV (measured with
  power no-vig too) than picks that stay above it. 1 look. Supports the pending power-no-vig proposal if 'drop' CLV < 'keep' CLV.
- D22b EXECUTION DELAY on REAL bets: minutes from alert to the user's tick vs true-close CLV. Hypothesis: ticks within 5 min have higher CLV than later
  ticks. 1 look (cut fixed at 5 min before looking).
- D22c BETRIVERS as a real book (thread 7): verified-offered BetRivers test-book picks, true-close CLV vs Pinnacle, split by date: train = before Dec 19,
  holdout = Dec 19 on. Hypothesis: CLV > 0 in both halves, holdout 90% interval above 0. 1 look (Caesars printed alongside as the comparison, not a test).
Results (Dec 22): D22a no difference (drop +0.6% vs keep +0.7% power CLV, n=40/45) -> power no-vig is a measurement fix, not a filter. D22b fast ticks CLV -1.2% (n=12) vs
+0.2% at 15-60 min -> hypothesis FAILS on CLV (n<30); fill is better when fast (12/12 vs 25/34). D22c BetRivers FAIL (power + verified: train -0.9%, holdout +0.5% [-1.1,+2.0]).
AI critiques logged in FINDINGS. Looks today: 3 + 4 split checks. Running tally ~222, 0 new bettable edges since the AGREE rule.

## Dec 22, 2026 (6:15 AM): S3 college AGREE replay, read once (1,459 games)
- PRIMARY totals+ML, 3 min: n=182, +3.3% vs Pinnacle's close [+2.5,+4.1], 87-93, ROI +3.1% [-10.8,+16.9] -> meets the frozen PASS line, but NOT ACCEPTED: failed a data check made after the read.
- Why: vendor prices look frozen (median "life" 347 min; ~130 of 182 unchanged to the end). Against our own ticks Dec 14-20 (looser gaps, 1.5%/0%): our book's price confirmed 3 min later 45 of 62, midway
  through its life only 26 of 62. Confirmed ones under the live rule: n=10, +1.1% [-2.6,+4.8]. Moneylines also use proportional no-vig, which flatters underdogs ~2 pts.
- Real alerts are the better evidence: 27 verified, true-close CLV -1.5%. AGREE stays paused. OddsPapi college history must not be used for price availability.
- The same frozen-price risk applies to the S8 prop lead (vendor data too): judge it only on the live gap test.

### L1 BOOK-SPEED MAP (Dec 22, user chose it; written BEFORE computing). Data: our tick collector (odds-data ticks/, SBR Dec 14-15 + Action Network Dec 18 on), 0 credits.
Question: where do AGREE-size gaps (book >= 2% vs Pinnacle no-vig, >= 1% vs other US median, gap_life.py definitions) stay up long enough to bet by phone, and are THOSE
prices still good vs Pinnacle's last pre-tip price? Bettable = the gap is still open 5 minutes after it first appears (delay fixed now, 3 min shown for reference).
Cells = book (DK/FD/Fanatics) x league x market (m/s/t) x ET hour band (<12, 12-17, 17+). Explore = games before Dec 20, check = Dec 20 on.
A cell is a LEAD only if: n >= 30 bettable episodes in each half, mean CLV of bettable episodes > 0 in both, and the check-half 90% interval above 0. Expect noise:
~54 cells. Report the whole map (survival at 3/5/10 min, median life) regardless. Fanatics prices on SBR flicker and were 1/49 really offered: Fanatics cells are flagged, not leads.
L1 RESULT (Dec 22): only 92 AGREE-size gaps Dec 14-21 (FanDuel 71, DK 16, Fanatics 5) -> no cell reaches n >= 30 per half; the pre-registered cell test CANNOT be judged.
Coarse map: 79% still up at 3 min, 58% at 6, 32% at 15 (median 6.5 min). Bettable (up at 5 min) n=61 CLV +0.4% [-1.0,+1.8]; gone within 5 min +0.4% (n=31): surviving gaps are NOT worse,
but not good either. By half: explore +1.6% (n=32), check -0.8% (n=29). Morning (<12 ET) gaps last longest at FanDuel (median 15 min) and are the worst (-2.2%, n=21); evening 17+
+2.4% [+0.9,+4.0] n=20 (post-hoc, 1 of ~12 cuts; Dec 19 R1 time-of-day cut flipped). ML CLV here is proportional no-vig (flatters dogs). VERDICT: no latency edge for phone alerts at AGREE size.
PRE-REGISTERED (free, ticks keep collecting): L1b = bettable gaps first seen 17:00 ET or later, episodes from Dec 22 on only, POWER no-vig for MLs. Read at n >= 30 (~Jan 2-5).
PASS = mean CLV > 0 with 90% interval above 0 -> then a paper alert test. Otherwise time-of-day is closed for good. Tally ~232.

### E1 RANKED PROJECTION SOURCES (user idea, Dec 22; written BEFORE computing; free data)
Facts first: FantasyPros' NBA API has no accuracy ranks and no per-expert projections (8 experts, preseason rankings only). NFL: accuracy ranks exist for RANKINGS; the ranked experts'
projection filter returns the blend. The NFL blend lists source ids 71, 72, 11, 7493, 7689.
E1a: do those ids return separate yardage projections? E1b: if yes, mean absolute error of each source (and the blend) vs actual yards, 2026 weeks 1-15, QB pass / RB rush / WR+TE rec,
players the blend projects for 150+/30+/30+ yards who played. Pick the best source on weeks 1-8, score it on weeks 9-15 vs the blend. A real skill gap = the weeks 1-8 winner beats the blend
on weeks 9-15 with a 90% by-week interval below 0. This tests ACCURACY only, not betting lines (needs lines: separate step).
E1a RESULT: FAIL, no separate projections. All 5 blend sources and all 13 listed NFL experts return the identical blend (84 of 84 WR rows); 4 NBA experts x 4 parameter names: 111 of 111 identical.
E1b cannot run (no per-source numbers to score). What IS ranked and separable: NFL weekly RANKINGS, past weeks included (top-10 filter works for weeks 3, 9, 15).
OPEN (E2, needs lines, not started): top-10 vs rest NFL ranking disagreements (~64/week, 829 in weeks 1-13; right side of the fantasy finish 53.6%) against yardage PROP LINES.
Break-even at -110 is 52.4%. Lines must come from OddsPapi history (other vendor, free) for weeks 1-15; going forward Pinnacle's free NFL lines are in ticks ('pinp'). About 190 more by week 18 = too few alone.

### E3 DO TRACKED NBA PICKERS STAY GOOD? (Dec 22, user: dig into the NBA side of the FantasyPros website). Written BEFORE pulling any of the pages used in the test.
Seen already: BettingPros (FantasyPros' betting site) own NBA prop model 2026-27: 5,295 picks, 48.9%, -2.6% ROI; best markets threes +5.3% (n=1,001), blocks +14.6% (n=202); NBA GAME-pick leaderboard this season.
E3a (people): every NBA PROP picker listed on the 2025-26 leaderboard; what are their 2026-27 records? PASS = pooled 2026-27 ROI of last season's top 25 > 0 with n >= 500 picks and 90% interval above 0.
  Caution: boards list only the top 75 by ROI, so anyone who fell off is invisible = biased UP. If this season's record can't be read for the missing names, E3a cannot pass, only fail or stay open.
E3b (their model): are threes and blocks also > 0 ROI in 2025-26 (same page, last season)? PASS = both > 0 last season. Star rating 5 only: ROI this season and last season both > 0?
3 looks. Prices are as published by the site, not verified as available to us.
E4 (written before pricing it; found by looking = post-hoc): FantasyPros rebounds projection 1.5+ off the line, bet FP's side at the best DK/FD/Fanatics price at first look (season_bt.py line + price logic).
PASS as a lead = ROI > 0 in both Oct 20-Nov 20 and Nov 21-Dec 20 with pooled 90% by-game interval above 0. Same cut shown for the other 3 stats (4 looks).
E3 RESULTS (public pages rendered Dec 22, 0 credits):
- E3a NOT A PASS (cannot pass by design): 0 of last season's top 50 NBA prop pickers (BettingPros, by ROI) are in this season's top 75; Nov top 50 -> Dec top 50: 2 of 50; Oct -> Nov: 5 of 50.
  Boards show only the top names, so losers are invisible; median listed picker has 49 picks this season. Consistent with luck, does not prove no one has skill.
- E3b OPEN: last season's model record is not public (calendar starts Sep 15 2026). This season BettingPros' own model: all 52,934 picks -1.1% ROI; 5 star -2.6% [-4.8,-0.4] n=5,295;
  4 star +1.6% [-0.4,+3.6] n=6,085; 3 star +0.7%; 2 star -1.8%; 1 star -9.9%. Its top picks lose. Markets flip between stars (threes +5.3% at 5 star, -5.5% at 4 star) = noise.
- FantasyPros help page: NBA daily projections are "created in-house", not an expert blend.
- FP final projection vs sportsbook main line, same players, 424 games Oct 20 - Dec 20, avg miss: points 5.12 vs 4.91, rebounds 2.03 vs 2.01, assists 1.68 vs 1.66, threes 1.15 vs 1.19
  (threes: line is .5-rounded and the tie rule picks the higher line, so not evidence of skill).
- E4 FAIL: rebounds gap 1.5+: n=988, 55.9% vs 52.6% expected, ROI +1.0% [-3.9,+5.8]; points 3+ +0.6% [-5.3,+6.5]; assists -2.2%; threes -3.1%. Points Unders +9.4% (n=294) = post-hoc 1 of 16 cuts;
  final projections carry hindsight.
OTHER TRACKERS: DailyOverlay grades NBA DFS sources 2015-16 on (DFS value, NOT stat projections or prop lines): 2025-26 RotoGrinders Core Plays 1st (5 seasons running), FantasyPros 20th of 21 (4.27).
  Springer study (Feb 2022, 1,658 projections): Daily Fantasy Nerd and free Daily Fantasy Fuel best, RotoGrinders 3rd, FantasyPros 4th of 4 and biased high; paid gains < 10% over a 5-game average.
  EdgeRanked 2026-27: avg miss 4.7/1.9/1.4/1.0 (P/R/A/3, n=8,035); FantasyPros on its own projected players 4.81/1.92/1.41/0.93 (n=7,571) = about equal, player sets differ.
Tally ~240.

### W1 WOMEN'S COLLEGE FAVORITES (Dec 22, from the user's real record: 28-13 on NCAAW spreads, nearly all favorites). Written BEFORE pulling any odds or results beyond his own bets.
W1a: closing-line value of his NCAAW spread bets vs ESPN's closing spread (points; positive = he got a better number). W1b: ALL D1 women's games, favorite's spread, Nov-Dec: 2024-25, 2025-26 and 2026-27.
Hypothesis: favorites of 15+ points cover > 52.4% at the opening spread. PASS = > 52.4% in each season with n >= 100 and pooled 90% interval above 52.4%. Secondary (reported, not decisive): 7-14.5, 15-29.5, 30+,
ranked favorites, closing spread. Exclude his own games in a second read (they are why the idea exists).
W1 RESULT: W1a strong (+2.88 pts vs close, 34 better / 6 same / 0 worse, n=40). W1b FAIL as registered (2024-25 season 49.7%), pooled 55.7% [52.3,59.1] at the open, 50.4% at the close. Tally ~250.

### W2 OUR OWN WOMEN'S MODEL (Dec 22, user request; written BEFORE pulling the new data or fitting anything)
Data: ESPN D1 women's scores + open/close spreads, 2023-24 to 2026-27 (to Dec 21). Model: walk-forward team ratings from margins only (only games before that day), home edge, carry-over from last season, margin damping.
Tune parameters (carry-over, update speed, margin cap, home edge) ONLY on 2023-24 and 2024-25 by error of predicted margin (not by betting results). CHECK = 2025-26, HOLDOUT = 2026-27 (one look each).
T1 copy test: on his ~40 picks, does the model (rating line vs the number bet) take his side? Compare with how often it takes the favorite in ALL lined 2026-27 games (base rate), since he mostly bets favorites.
T2 edge test: bet the model's side at the OPENING spread when it differs by >= 3 points (primary; 5 and 7 also shown). PASS = > 52.4% AND average line move toward us > 0 in BOTH 2025-26 and 2026-27, pooled
90% interval above 52.4%, AND better than blindly betting the favorite in the same games. Closes that moved > 12 points are dropped as corrupted. Outcomes of 2026-27 big favorites were already seen in W1 -> the baseline matters.
W2 RESULT (Dec 22): T1 our model takes the friend's side on 29 of 37 games at the number bet (24 by 3+); base rate for favorites 63-64% -> similar view, not a copy (40 picks cannot identify his formula).
T2 PASS on the written rule: 3+ pts off the OPEN: 2025-26 197-145, 2026-27 140-103, both 57.6%, pooled [54.2,61.0]; move +1.8 pts, 336 for / 80 against. Vs blind favorite same games 55.9% (gap not significant).
KILL-CHECK, number got: open +10.0% ROI; 0.5 worse +8.4%; 1 worse +5.4%; 1.5 worse +1.6%; 2 worse -2.2%; halfway to close +3.8%; close 0.0%. Favorites at 1.5 worse 55.1% [50.5,59.5]; underdogs 48.7%.
Nearby parameter settings: 51.4%-56.0% at the open -> the exact 57.6% is likely flattering. Model adds nothing beyond the close (weight 0.09 +-0.12), 0.34 +-0.10 beyond the open.
AIs: Gemini Pro (open may be unbettable; test the 8 AM line = decisive), Gemma 4 (open timestamps; favorite bias), Nemotron (look-ahead through tuning: checked, WRONG, parameters used only 2023-25). Tally ~265.

### P-TYPE (Dec 22, user: which prop types won for me?). His real props: 103 (59-44, +$221 est.). Found by looking (about 30 cuts): Points Over, line 10-14.5: 8-2; Overs on rebounds/assists 6-12.
Written BEFORE checking the season data: under the BET NOW rule (season_bt.py bets, Oct 20 - Dec 20), Points Over 10-14.5 has ROI > 0 with its by-game 90% interval above 0, in games he did not bet. Rebound+assist Overs shown as the mirror claim.
P-TYPE RESULT (Dec 22): FAIL. Points Over 10-14.5 in the season data, his games removed: n=155, 50.3%, ROI -2.6% [-14.7,+9.4] (BET NOW rule); any lean n=1,181 -4.5% [-8.8,-0.2]. His 8-2 is luck-sized.
Mirror claim also fails: Rebound+Assist Overs (his 6-12) were the BEST season cell under BET NOW: 218 bets, 55.5% vs 48.0% expected, +10.9% [+0.1,+22.0], but any-lean n=6,075 -3.3% -> post-hoc lead only, 1 of ~20 cells.
MEN'S TOTALS: all logged NCAAB totals 54-28, +21.3u, true-close CLV +1.9% [+0.5,+3.2] (n=65); alerted 21-11, +0.7% [-1.3,+2.7] (n=30); user-placed 16-9, +0.2% (n=23). Restarted at his request.

### P-GAP (Dec 22, user: do bigger projection-vs-line gaps do better?). Oct 20 - Dec 20, first look per prop, 4+ books, min 15+. Exploratory, about 40 cuts; FP finals carry hindsight.
Points by line level x gap: no consistent pattern. Relative gap (all stats): win 51.0 -> 57.9% as gap grows, ROI -4.0 to +0.4 (none clearly > 0).
One stand-out: points UNDER, projection 3-5 below line: n=165, 63.0%, ROI +19.3 [+8.6,+29.7]; Over at the same gap -6.7. POST-HOC LEAD only; needs forward games (after Dec 20). Gap 5+ Under n=38, +13.9.

### P-BLEND (Dec 22, user: better projections + slices). blend_proj.py: market prob + FP, last5/last20, minutes, missing teammates. Fit on Jan-Apr 2026, tested Oct 20-Dec 20 2026.
Own projection avg miss vs line: PTS 5.00 vs 4.97, REB 2.03 vs 2.05, AST 1.75 vs 1.76, 3PT 1.20 vs 1.22 (about equal).
First price (<=10h): test edge>=5% n=1311 ROI +6.1 [+1.7,+10.4]. SAME test at last price >=30 min pre-tip: n=823 ROI +2.5 [-3.4,+8.5]; edge>=8% +10.3 -> +2.7. Gap mostly consistent with FP-final/missing-player hindsight (not isolated). Not proven; not adopted.
P-GAP lead (pts Under, gap 3-5) at late prices: Oct-Dec +4.1 [-5.4,+13.7], Jan-Apr +5.2 [-8.2,+18.7]. Lead not confirmed.
Forking note: the training book minimum was lowered to 2 after a first run (only 697 training props at 4).

### NBL1 (Dec 22, user: test Australia NBL). Written BEFORE any NBL data was seen. Source: aussportsbetting.com nbl.xlsx (personal use only: NEVER commit the file).
Model: walk-forward team ratings from margins (only earlier games), home edge, season carry-over, margin cap. Tune on seasons through 2022-23 by margin error only.
Test once on 2023-24, 2024-25, 2025-26, 2026-27 to date: bet model side at the OPENING line when it differs by >= 3 pts. PASS (to paper test) = pooled 90% interval above 52.4%,
line moves our way on average, and >52.4% in at least 3 of 4 seasons (2026-27 counted only if n>=20). Report vs blind favorite and at 1 pt worse. Totals: same rule, separate look.
NBL1 RESULT (Dec 22; nbl_model.py): SPREADS FAIL: 3+ off open 107-89, 54.6% [48.7,60.4]; 2024-25 39.7%. TOTALS meet the written rule: 164-116, 58.6% [53.7,63.3], move +2.3,
1 pt worse 56.1%, at close 52.5%. KILL CHECKS: blind Over at open already 54.4% [51.1,57.7] (openers ~1.4 low vs close); model Overs 112-66 (62.9%), Unders 52-50; 2026-27 model 22-20
(blind Over 52-43). Openers are bet365/Betr, not his books. Paper test only if his books' early NBL totals can be recorded.
NBL1 paper, DraftKings screenshot Tue Dec 22 4:01 PM ET (not necessarily openers). Totals / model: Melbourne v Cairns 198.5 (-108 O/-112 U) / 194.7 -> Under by rule (3+), weak side;
Adelaide v Perth 190.5 / 188.5 no pick; Sydney v Illawarra 189.5 / 192.2 no pick (under 3). No money.

### D23a NEWS-LATENCY MAP (Dec 23 daily run; written BEFORE computing; 0 credits; our own ticks Dec 14-22). Counts as 1 look (tally ~266).
Question: when ESPN posts an NBA player as Out/Doubtful, who moves first (Pinnacle vs DK/FD), and how often is there a window where Pinnacle has
moved but DK/FD still show the old number >= 5 min after the ESPN post (a phone-bettable window)?
Events: 'inj' ticks, lg NBA, new status Out or Doubtful, the player's PREVIOUS logged status exists and was something else (no first-sightings =
no collector-restart artifacts); player's max FantasyPros projected minutes (fp_today.json history) >= 20; his team's game tips 10 min - 12 h later.
Move: Pinnacle spread (home number) or total changes by >= 0.5 vs the last Pinnacle tick before the ESPN tick. Window: -120 to +60 min around it.
Control: the same games, 60-min windows with no qualifying event for either team within 90 min, same hours-to-tip band (0-3, 3-6, 6-12 h).
Report: P(move within 60 min) news vs control; Pinnacle move time vs ESPN tick (median, share before); DK/FD time to reach Pinnacle's new number;
share of events with the bettable window. Decision rule: bettable-window share >= 20% with n >= 15 events -> design a paper test next run
(not this run). Otherwise log as a map only. Spread direction (towards the team that lost the player) is reported, not tested.
D23a RESULT (news_latency.py): 80 qualifying ESPN Out/Doubtful changes (28 with a Pinnacle Points prop >= 9.5; FP minutes history is not kept, so the 20-min filter was
replaced by that proxy, logged in the script). Pinnacle moved >= 0.5 in -120..+60 min on 67/80, and moved BEFORE the ESPN post on 60/67 (median 55 min earlier).
News windows move more than control windows (0-3 h to tip 59% vs 24%; 6-12 h 54% vs 25%) -> the feed reports real news, but late.
Stale check (measurement fix in the same run, not a new variant: book still at Pinnacle's OLD number 5 min after Pinnacle's move): news-linked 13/52 (25%) vs all other
Pinnacle moves 137/581 (24%) -> books are NOT slower on news moves. Stale numbers beat Pinnacle's close by ~+1 pt in points, but I1 (Dec 20) already showed that this
shape loses ~1.2% EV after price shading. Decision rule (bettable window >= 20% with n >= 15) was met only on the loose first measure (44%), which counted normal
0.5-pt disagreements; on the refined measure the window is no different from any Pinnacle move = I1 again. VERDICT: map only, no paper test. ESPN's injury feed is
~1 h behind Pinnacle; any injury edge needs a faster source (official NBA report, beat writers) timestamped by us. Note for N2 (inj_test): its 'nba' source events
are the ones worth judging; 'espn' events are late by construction. Tally ~266. Red team: Gemini 3.8 Flash (ESPN is a batched aggregator; 3-min ticks alias; stale
DK/FD numbers are partly phantom; official report drops at :15/:45 past (claim, unverified)).

### D23a-2 NEWS-LATENCY RERUN WITH THE OFFICIAL NBA REPORT (Dec 23, chat session; same pre-written D23a rule, new source; 0 credits). Tally ~267.
Source: github.com/hardy0109/nba-injury-reports (official report every 15 min; median 1.0 min from report time to saved). First listing for a game is not counted as a change.
RESULT: 71 changes to Out/Doubtful, Dec 14-23. Pinnacle moved >= 0.5 in -120..+60 min on 53; first move came BEFORE the report on 41/53 (median 50 min earlier). Within 60 min after the
report it moved on 49/71 (control windows ~22-25%), so the report is real news but the first move is usually gone. DK/FD still at the old number 5 min after a news-linked Pinnacle move:
20/62 (32%) vs 146/611 (24%) for all other moves: not clearly different, 13 games. VERDICT: dead for sides and totals, same as D23a. Props not tested.

### W3 WOMEN'S MODEL + MISSING REGULARS (Dec 23, user request; written BEFORE pulling the box scores or fitting anything)
Data: W2 games and ESPN open/close spreads (2023-24 to 2026-27, to Dec 21) + box scores from github.com/sportsdataverse/wehoop-wbb-data (CC-BY-4.0). Base model = W2 with its frozen parameters.
Regular = averages 15+ min over games she played this season (3+ played) and played within the team's last 8 games. KNOWN-OUT = a regular who did not play in the team's LAST game (known before today's game;
today's box score is never used for the main test). Value = one of two: (a) her average minutes / 40, (b) her average box value per game (points, rebounds, assists, steals, blocks, less misses and turnovers) scaled to points.
The rating already absorbs long absences, so the input is M = value out now minus its recency-weighted average over past games (weight tuned). Adjusted fair = fair - B * (M_home - M_away).
Tune value type, weight and B ONLY on 2023-24 + 2024-25, by error of the predicted margin (not by betting results). Test 2025-26 and 2026-27 once (both seasons were already used once for W2: not fully fresh).
PASS = all of: (1) smaller average miss than the base model in games with |adjustment| >= 1 point, 2025-26 on; (2) in those games, betting the side the adjustment points to at the OPENING spread wins > 52.4% and
the line moves toward it on average, 90% by-day interval of the line move above 0; (3) W2's 3+ point bets at the open do no worse with the adjustment than without. Also shown: hindsight version (today's actual absences)
as the ceiling, to separate "injuries do not matter" from "we cannot know them in time". Fail any = not added to the paper model. Counts as 1 idea (tuning grid reported). Tally ~268.
W3 RESULT (Dec 23): FAIL as written (2 of 3 conditions). Tuned on 2023-25: box value, weight .05, B=1 (72 fits + 36 zero). (1) games with 1+ pt adjustment, 2025-26 on: miss 11.36 -> 11.30, change -0.064 [-0.151,+0.022], n=601.
(2) healthier side at the open 76-58, 56.7% [50.0,63.2], but line move +0.03 [-0.32,+0.35] -> not above 0 = FAIL. (3) 3+ bets 337-248 57.6% -> 342-245 58.3% (only 64 bets differ). Not added to the paper model.
69% of regulars who missed the last game miss today too. POST-HOC (today's box score, NOT knowable from this data): when a regular who played last game is out today, the healthier side covers the CLOSE: value .5+ 56.1% [53.3,59.0]
(n=747; by season 52.0, 65.7, 60.3, 45.0), star-size 1.0+ 60.5% [55.9,65.1] (n=271). ESPN's women's close does not move for them (-0.01). Lead only: needs pregame absence news with a time stamp and a line still up.
### S1 "THE ANGLE" REBUILD (Dec 23, user: rebuild public pick services and test their real accuracy). Written BEFORE computing.
VSiN's published rule: Peterson + Torvik + Haslametrics ALL make a team the favorite while the market has it as an underdog -> take the points. Claimed 76-34 ATS (since Jan 22 2026). Their past daily projections are not free to pull in bulk,
so REBUILD = three of our own walk-forward ratings built three different ways from scores only (online margin rating; ridge margin on all games to date with last season as prior; offense/defense per-game points), men's games, ESPN open/close.
Settings by margin error on 2022-23 and 2023-24 only. TEST 2024-25, 2025-26, 2026-27 (to Dec). Primary: all three favor the team by > 0, team is an underdog at the OPEN, bet the open. Also at the CLOSE, and the comparison: blind small underdogs (+0.5 to +4).
PASS = > 52.4% at the open with by-day 90% interval above 50% AND line move toward it > 0 AND beats blind small dogs. At the close > 52.4% too = the claim itself is plausible. Tally ~269.
S1 RESULT (Dec 23): meets the written rule, but is about break-even. 2024-25 to Nov 29 2026 at the ESPN/DraftKings open: 400-358 52.8% [50.1,55.6], ROI at -110 +0.7%, line move +1.23 [+1.03,+1.42]; by season 51.2, 53.6, 55.2; tuning year 49.8%.
Blind small dogs 50.5%. At the CLOSE 406-379 51.7% [49.0,54.6]. So the line moves toward it but the claimed 69% (76-34) is not what the idea returns over 758 games. Not an exact copy (their Peterson/Torvik/Haslam numbers differ from ours).
Their own record after it was publicized at 38-10 (Feb 2026): 38-24. Scripts: s1_angle.py, research/ncaaw/w3_missing.py, w3b_close.py. Fair price used: none (opening and closing spreads only; not Pinnacle).
SERVICES CHECKED (published, self-reported): RAS college football 1999-2026 1185-918-21 56.3%, avg CLV +2.19 pts, beat close 87.4%; plays whose line did NOT move their way 94-88; CLV by season 2.84 (2022), 2.10, 2.20, 1.58, 1.30 (2026: 52.4%, -0.45u).
GODDS (books vs Pinnacle no-vig, favorites -150 to -300, the same idea as ours): 1357-1194, -0.4% ROI; college basketball 50-75. RAS terms forbid copying their material: only totals noted, no pick log saved.

### PAPER TESTS STARTED Dec 23 (user yes): rules are in the file headers, written before any game. 0 credits. Tally ~271.
OP1 women's OPENING LINES (auto/line_watch.py, line_watch.json, every ~75 s): W2 number at the first DK/FD spread truly caught, 3+ off, still there 5 min later. W3b women's STARS OUT (auto/ncaaw_absence.py, ncaaw_absence.json).
All tests are listed in paper_tests.json / PAPER_TESTS.md (auto/paper_tests.py: edit its list whenever a test starts, pauses or ends).
ABSENCE SOURCES: SEC, Big Ten, ACC, Big 12, Big East and Mountain West publish availability reports for conference games (night before or game morning, update ~90 min before tip). SEC and Big 12 pages load through HD Intelligence, MW through faktorsports;
no permission for automated reading found -> NOT collected by script. ncaaw_out.json ({"out":[{"player","status":"out","seen","src","url"}]}) takes names found by hand or by web search.
OPENER TIMING (ticks Dec 15-23, men's college; the collector looks at tomorrow only from 5 PM ET, so earlier openers were cut off). DraftKings first totals truly caught: 199 of 286; same number after 15/30/60 min: 88/76/67%.
FanDuel 90 of 286: 84/82/79%. Women's job really ran about hourly, not every 30 min (GitHub delays), so first women's numbers were often missed.

Private college totals study (ras/ in the private repo), Dec 23: 1 idea, tally ~272.

Private college totals study, Dec 23: night-before openers retested with results through two days before; passed; live at $15 with his yes (details private).

Private NBA totals study (nba/ in the private repo), Dec 23: 1 idea, FAILED at book openers and at 1 PM prices. Tally ~273.

Private college first-half totals study, Dec 23: 2 ideas, both FAILED (full-game bet is better in the same games). Tally ~275.

### Dec 24, 2026 daily run
0 new ideas (contest skipped: private repo not attached to the scheduled run). Tally stays ~275. Re-reads only, no new variants: step 5b filters, gap_life (n=129, CLV 0.0%), who_moved (13 vs 25, unchanged).
NOT PURSUED: NHL "visitors must fly on game day after the holiday break". The labor deal bars travel Dec 24-26, but not when Dec 26 is a Saturday, as this year (11 games on Dec 26), so the setup is absent in 2026;
in other years it is ~10-14 games a season, too few to ever test.

## Dec 24, 2026: NFL PROP UNDERS (his yes). Rules written BEFORE any NFL prop price was pulled
Data: OddsPapi price history (DK, FD, Fanatics + MGM, Caesars, BetRivers + Pinnacle), 2026 weeks 1-16 (and 2025 if the free history reaches it); results and snaps from nflverse. Paper only.
Look: the last price 3 hours before kickoff. Line = each book's line whose two sides are closest to even; bet the Under at the best of DK/FD/Fanatics (highest line, then best price), price -125 to +130, one bet per player+stat.
Player must have played a snap (otherwise void); played with no stat = 0. Nothing is tuned, so all of it is a test (ideas come from published 2020-22 work, PFF and 4for4).
- N1 PRIMARY: every Under on receiving yards, receptions, rushing yards, passing yards.
- N2: running backs' receiving-yards Unders. N3: receiving-yards Unders with a line of 19.5 or less.
PASS = ROI 90% range (by game) above 0 AND 100+ bets AND average value vs the no-vig median of the other books at the last pre-kickoff look, same line, above 0. N2/N3 are second looks: judged at a 95% range.
Context, not rules: each stat, position, book, week half, ROI of the mirror Overs, how often Unders beat the no-vig price (is the market biased at all?). Even a pass is only a paper-test proposal for 2027. Injuries: only what is in the price. Tally +3.
RESULT (Dec 24): N1, N2, N3 ALL FAIL. 224 games, weeks 1-15, 356 players, price 3 h before kickoff at the best of DK/FD/Fanatics.
- N1 all Unders 2686-2639 (50.4%), avg 1.921, ROI -3.5% [-6.2,-0.8]; value vs the other books' no-vig close -4.7% [-4.8,-4.6] (n=2,904). N2 RB rec yds 314-286, -1.3% [95%: -7.6,+5.7], value -4.9%. N3 lines <=19.5 534-499, -2.7% [95%: -8.3,+2.8], value -5.0%.
- Unders won 48.8% where the no-vig price said 49.1% (n=3,028): no Under bias left in the price. Overs 2720-2876, -6.3%. The cost is the vig, about 4 to 5%.
- By time: weeks 1-12 about even, weeks 13-15 520-633. Lead found by looking (NOT a rule, 7 stats looked at): rushing-yards Unders 537-439, +3.6% [-1.2,+8.4], but value vs close -5.2% and -6% in weeks 11-15.
- Gaps: 66 players had no name (724 player-stats, hurt or benched players likely among them); they would have to win about 70% to lift N1 to break-even. Data: odds-data papi_props/nfl; script research/model_study/nfl_unders.py; name map from OddsPapi /players. About 27 OddsPapi requests used, 0 Odds API credits.

### Dec 25, 2026 daily run
0 new ideas (contest skipped: private repo not attached). Tally stays ~278 (~275 + 3 NFL prop Unders looks on Dec 24). Re-reads only: step 5b filters, gap_life (n=131, +0.1%), who_moved, L1b count (5 of 30; results not looked at).
NOT PURSUED: high-altitude home teams in college basketball. KenPom's study of point spreads (five seasons, half the spread difference between home and away meetings) already gives Denver 4.4, Utah, BYU and New Mexico 4.0 and Air Force 3.7
points against an average of about 3.3, so the men's market pays for it. Women's is unmeasured; only worth it as a contest idea using our stored women's opens and closes.

Dec 25 (user request): outside women's model ncaawbb vs DK open/close: worse than the close by 1.07 points; its line move is mostly the general drift toward favorites. Tally ~282.

### TR1 BACKTEST OF OUR T-RANK-STYLE WOMEN'S RATING (Dec 25, user request). Written BEFORE pulling the lines or computing any bet.
Data: ESPN/DraftKings (older seasons: ESPN's listed book) women's open + close spreads, 2023-24 to 2026-27 (to Dec 23). Rating frozen: rho .8, G0 4, home .014, recency on; points scale + home edge fitted on 2024-25 only (1.04 / 2.67). Walk-forward, games before that day only.
2023-24 has no prior season -> not used for bets. PRIMARY: bet our side at the OPEN when 3+ points off, -110, seasons 2025-26 and 2026-27. PASS = > 52.4% in BOTH, pooled 90% by-day interval above 52.4%, average line move toward us above that of blind favorites
in the same games, and win rate above blind favorites in the same games. Also shown: 1.5 and 5 points off, the close, half a point / 1 / 1.5 worse than the open, favorites vs underdogs, W2 on the same games. |open - close| > 12 dropped as corrupted.
ADJUSTMENTS (second step): candidates fixed now: (A) average with W2; (B) separate scale for big mismatches; (C) scale and home edge refitted by month; (D) average with the opening line (weight fitted). Choose by margin error on 2024-25 ONLY, then one look at 2025-26 and 2026-27.
An adjustment is kept only if it lowers the margin error on both later seasons. Caveat: W2's results on these seasons' lines are already known, so they are not fully fresh. Tally +5 (~288).
TR1 RESULT (Dec 25): PASS on the written rule (line-move part is a tie: +1.74 vs +1.72 blind favorites). Pooled 246-179 57.9% [53.8,61.9]. Adjustment C (scale by month) kept: 253-164 60.7% on the same two seasons. Needs new games. Tally ~288.

### TR2 WOMEN'S MODEL 2 PAPER TEST (started Dec 25, user yes). Rules in auto/ncaaw_trank.py, written before any graded game; the favorite-drift comparison was corrected the same day before any game (all caught openers, not only the picked games).
Elo scale frozen: 0.07866 points per Elo point, home 3.97, fitted on 2,067 games to Dec 23. No new look at past results. Tally unchanged (~288).

### Dec 26, 2026 daily run
0 new contest ideas (private repo not attached). P26 (re-read of existing props, no rule written beforehand, so a lead at most): NBA props split by stat, 4 groups. Points win in both time halves but their prices are ~4% worse than the close, like the rest. NOT proposed.
Re-read at 100 graded points props placed or logged from Dec 26 on: worth a proposal only if price vs close >= 0. Tally +4 (~292).
NOT PURSUED: college referee crews. Effect on fouls is real (KenPom: up to -3.6 per 40 minutes, about 12,000 games), no out-of-sample test vs the closing total found, and crews are not published centrally hours ahead (Gemini lead, unverified).

### F1 "ARE THE FILTERS WORKING" (Dec 26, his request). Written BEFORE computing.
Data: OddsPapi NBA prop history (papi_props, 8 half-to-ten-hour snapshots), same as S1, already read once, so nothing here is fully fresh.
Method: re-scan every snapshot and take the FIRST look at which ALL filters of a rule pass (S1b filtered the first look afterwards, the live app keeps re-checking). One bet per player, stat and side, best of DK/FD/Fanatics, 1 unit.
F1a DROP-ONE: live rule = line 3+, model edge 35%+, gap 20%+, 20+ min, 4+ books, odds -250 to +250, price within 2% of the US no-vig median. Remove one filter at a time. A filter WORKS if the bets it blocks do worse than the ones kept, on both ROI and value vs the last pre-tip no-vig median at the same line.
F1b CHANGE SEARCH: grid = price gate (none,-5,-4,-3,-2,-1,0%) x model edge (0,10,20,35,50%) x side (both, Over, Under) x stat (all, points, rebounds, assists). Choose on TRAIN (Oct 20 - Nov 20) the cell with the most units among cells with n >= 50 and value vs close >= -2%. Score ONCE on HOLDOUT (Nov 21 on).
PASS = holdout ROI 90% by-game range above 0 AND value vs close above 0. Also report how often a grid winner this good appears when results are random draws from the market's own chances.
F1c MEN'S TOTALS and other scanner picks: bets sent vs picks each filter blocked, value vs Pinnacle's true close (clv_recheck). Description only, no rule chosen from it.
Injuries: projections are the day's final version (hindsight in our favor). Players who did not play are dropped.
F1 BUG (found on first read): "blocked by" matched bets on payout, so a win at another price counted as blocked. Fixed: a bet is blocked only if the live rule never bets that player, stat and side.
F1d FOLLOW-UP, written after F1a, before computing: filters 'line 3+' and 'gap 20%+' looked like they block good bets. Re-check with POWER no-vig (proportional flatters long prices), train/holdout halves,
and Jan 5 - Apr 12 2026 games (not used in F1; vendor coverage of our books is thin and some FanDuel lines were mislabeled, so supportive only). To be a candidate: blocked bets show ROI > 0 AND power value vs close > 0 in BOTH halves.
F1 RESULT (Dec 26; 424 games Oct 20 - Dec 20, script filter_test.py, output numbers are per 1u):
- LIVE rule re-scanned at every snapshot: 280-237, +41.7u, ROI +8.1% [+0.6,+15.2], value vs close -1.0% [-1.3,-0.6] (n=456). Halves +2.9% / +15.0%. Win record ahead of the prices; projections are final versions (hindsight).
- F1a WORKING: price gate (blocks 356-351, -25.5u, close -3.4%; without it 1,224 bets make +2.9u), model edge 35% (blocks 171-159, -6.7u, close -2.0%). NEUTRAL: minutes (+0.6u, n=104), books (n=46), odds (never binds).
- F1a NOT CLEARLY WORKING: line 3+ blocks 254-294, +38.0u, +6.9% [-0.8,+15.1], power close -0.6% (-0.3 / -1.0 by half) -> FAILS F1d. Gap 20% blocks 83-84, +21.2u, +12.7% [-1.5,+26.9], power close +0.1% (0.0 / +0.2) -> does not clear F1d; lead only.
- F1b: 420 cells, 172 eligible. Best train cell (price -4%, edge 50%+): +27.0u, holdout 84-65 +20.0u +13.4% [-1.8,+29.5], close -1.3% -> FAIL. Luck alone gives a best cell that good in 78% of random seasons.
- Jan-Apr 2026: 17 live-rule bets, too few.
- F1c men's totals: sent 29-13 +13.6u, CLV +0.3% [-1.4,+1.9] (37); not offered 29-23, CLV +3.6% (36). DraftKings sent 4-3, CLV -4.8% (6); FanDuel 23-10, +0.6% (29).
- Replay finds ~8 bets a day, the live app 3 in the last week: vendor prices are often not bettable (S6). Do not read replay units as reachable. Counts as 1 study, ~435 looks.

### F2 "BETTABLE NOW" (Dec 26, his request to bet now). Written BEFORE computing. Same games as F1, so NOT fresh data.
Rules: V0 = live rule; V1 = live rule without the 20% gap filter; X = only the bets V1 adds. Realistic fill: at the NEXT saved look the same line is still up at one of DK/FD/Fanatics within 2% of fair by the same test, and the bet is made at THAT price (no next look before tip = no bet).
OK TO OFFER AS A LIVE HALF-BET EXCEPTION only if X, filled this way: ROI > 0 in both halves, value vs close (power) > 0 overall with a 90% range above 0, and the projection improves log loss on X against the market price. Otherwise say no.
F2 RESULT (Dec 26): FAIL. Added bets X, filled at the next look: 44-44 +12.7u, but Nov 21 on 14-23 -6.4u; power vs close -0.6% [-1.7,+0.6]; log loss model 0.7022 vs market 0.6933. The live rule filled the same way: 103-93 +10.0u +5.1% [-6.3,+17.2], close -0.8%. No paper test needed for the gap filter.
F3 (same day): boost-board rule at a 25% boost, straight moneylines -200..-140, fairest one per book per day: 220-139, avg odds 1.61, +7.5% [-1.5,+16.0] (expected +6.8%, 102 days); unboosted -1.8%. NBA only 46-33 +1.1% (n=79). Same data as t_boost.py.

### F4 "PRICE LIMIT 3% AND 4%" (Dec 26, his request: "Test 3% and 4%"). Written BEFORE computing.
Data: same OddsPapi NBA prop history as F1 (Oct 20 - Dec 20). Already read by F1 (its search included 3% and 4% cells, not reported one by one), so this is NOT a fresh test. All other filters stay as live.
F4a: full live rule at 2%, 3%, 4%, first qualifying price. ADDED bets = player+stat+side the 2% rule never bets, reported for 2-3% (added by 3%) and for all added by 4%.
F4b: the same, filled at the NEXT look if the line is unchanged and the price still meets that limit (as F2).
F4c: the app's own fp_ledger props since Dec 13 that pass the other filters, by price band at logging.
PASS (each limit separately, on the ADDED bets of F4b): units above 0 in both halves (to Nov 20 / Nov 21 on), average value against the last pre-tip price above 0 (power no-vig), and model or 90/10 blend log loss below the market's.
F4c cannot pass a limit by itself. Whatever happens, no live change: 3% and 4% only run on paper, read at 100 graded each. Counts as 2 more ideas.
F4 RESULT (Dec 26; 424 games Oct 20 - Dec 20, script price_limit_test.py): FAIL for both 3% and 4%.
- F4b (next look), ADDED by 3%: 115-90, odds 1.98, +22.0u, +10.7% [-0.1,+21.7]; to Nov 20 56-56 -1.9u, Nov 21 on 59-34 +23.8u; power vs close -2.4% [-2.9,-2.0] (176); log loss blend 0.6866 vs market 0.6926 (model alone 0.7624). Fails the first half and the close.
- F4b, ADDED by 4%: 252-212, odds 1.96, +29.7u, +6.4% [-1.4,+14.2]; halves +7.9u / +21.8u; power vs close -2.8% [-3.1,-2.5] (399); blend 0.6906 vs 0.6945. Fails the close.
- F4a (first look), ADDED: 3% 143-133 +4.7u, close -2.1%; 4% 255-257 -17.3u, close -2.6%. Whole rule 2% / 3% / 4%: +41.7u / +44.1u / +20.9u on 517 / 793 / 1,029 bets.
- F4c app log since Dec 13: 2-3% worse 2-1, 3-4% worse 3-3, more than 4% worse 25-12: too few in the bands tested.
- LIVE PAPER TEST from Dec 26: auto/limit_test.mjs, stored in fp_ledger.json limit_test. No bets, alerts, buttons or credits. Read each arm at 100 graded: propose live only if units > 0, average value vs the last pre-tip price > 0, and log loss beats the market.
LIVE CHANGE (Dec 26, user: "Change to 3% limit in the live now"): PRICE_GATE 2% -> 3%, half stake unchanged. An approved exception: F4 failed. Live bets 2-3% worse than fair are tagged limit3 in fp_ledger.json picks and read at 100 graded. The paper test now holds only 3-4% worse; arm 3 closed with 0 picks.

### Dec 27, 2026 daily run
No idea tested (contest needs the private repo). Looks added: 0; tally as in RESEARCH_STATE. Descriptions only: NBA openers by book (n=20), Wizards news alert (n=1).
WATCH ITEM W-N1 (not a test yet): bets alerted with a live edge over 15% vs Pinnacle. So far 1 (Wizards ML +315, gone in 3 min). At 5 cases, report how many could be bet and their true-close CLV; only then decide whether to propose the 25% limit on the live price.

### BP1 "ARE THE BOOSTED PARLAYS WORTH THE RISK?" (Dec 28, his request, open thread 0). Written BEFORE computing. Analysis only, 0 credits.
a) REAL: real_bets.json rows with a boost, settled W/L only, PROVISIONAL and open rows left out. Parlay = Parlay/SGP/Parlays/multi-leg odds boost. Straight = everything else, tokens such as Early Win shown apart. n, record, units at $30 = 1u and dollars.
b) THE BOOK'S CUT: for each parlay with leg prices saved, cut = 1 - (base parlay payout / product of the leg payouts). Fair chance needs no-vig legs; where only the book's own leg price is saved, assume 4.5% two-way hold per -110-type leg and say so.
   Break-even boost for n legs = the profit boost b where p x (1 + b x (D-1) + (D-1)) = 1, with p from the no-vig legs and D the base payout.
c) SAME TOKEN: rerun t_boost.py (B1, Dec 21) unchanged for 1, 2, 3 legs (cross-game only), same days and books. Report ROI, win rate, SE at 0/25/30/50%. Then simulate 50 and 100 boosts ($25 each) from its bets: average, 5-95%, chance of being down, longest losing run (median).
d) COST: credits used on boost checks on Dec 27 and stakes over $30.
VERDICT RULE: 'take' only if expected value > 0 after the cut with a fair chance from other books; 'better straight' if the straight bet with the same token has at least equal expected value or loses < 3% less with a much higher win rate.
BP1 RESULT (Dec 28; script boosted_parlays.py; his own record is in the locked file):
- Same token, same days (t_boost.py unchanged, 104 days, cross-game, prices already used in B1, so not fresh). At a 30% boost: 1 leg expected +14.6%, actual +15.0% (SE 5.6), wins 52%; 2 legs +20.7% / +24.1% (10.3), 28%; 3 legs +23.0% / +13.1% (15.4), 13%. Without a boost: 0.0 / -1.0 / -2.2% expected, +0.4 / +1.8 / -10.1% actual.
- 100 boosts of $25 at 30%: ends down 8% / 16% / 26% of the time; longest losing run about 5 / 11 / 20.
- Book's extra cut, seven slips with saved leg prices: 0-1.2% cross-game (4), 2.8-3.6% on SGPx or SGP (3). Legs were mostly unrelated; related legs are cut more (one outside test: 22-33% under the product of the legs, part of it fair).
- Break-even boost, ASSUMING each leg is 2.5% worse than fair: straight 4-7%, 2 legs 7-14%, 3 legs 11-21%, 3-leg SGP with a 5% cut 18-36%.
- VERDICT: the extra expected value of a parlay over a straight bet with the same token (~6-8% of the stake) is not confirmed by results and costs half the win rate or more. Straight by default; parlay only when the token requires one. Not tested: his heavy-favorite alternate lines (no other-book prices saved).
- What the older 'profit-boost parlays' line under Ruled out covered: cross-game parlays from B1 only; not same-game parlays or alternate lines.
Looks added: 0 new rules (reused B1); tally unchanged (~292). No contest idea (private repo not attached).

### Dec 29, 2026 daily run
No idea tested (contest needs the private repo). Looks added: 2 (first totals DK vs FD, and the still-bettable subset; see FINDINGS OP2). Tally ~294. Parked as a lead, not started.

### SC1 "BEST SCAN TIMES" (Dec 30, his request: optimize scan times from the data). Written BEFORE computing.
Data: OddsPapi NBA prop history (papi_props, 14 looks per game, 12 h to 2 min before tip), live rule as of today (line 3+, model edge 35%+, gap 20%+, 20+ minutes, 4+ books, price no worse than 3% under the US no-vig median).
Projections are the last ones of that day, so win rates of early looks are flattered; judge looks by value against the last pre-tip price first, units second.
Per look: how many bets qualify, average value vs the last price, units. Per PAIR of looks (each game is priced twice a day, 4 credits each): distinct bets, value, units.
Choose the best pair on games to Nov 30, 2026 (most units among pairs with value vs close no worse than the current pair's), score it once on Dec 1 on. The current pair is about 12 h and 1 h.
CHANGE only if the new pair beats the current one on value vs close on the later games, with at least 30 bets, and not fewer units. Counts as 1 study, ~90 pairs searched.
Scanner (game lines): his-book edges by ET hour logged, with true-close CLV; free feeds, so only the start and end of the day and the gap between looks can change.
Openers: hours at which first college lines were caught, and how much of the day the watchers were not looking.
SC1 RESULT (Dec 30; scan_times.py; 303 games Oct 20 - Nov 30, 178 games Dec 1 on; Jan-Apr 2026 has too few 4-book lines):
- Props, value vs the last pre-tip price by first look: 12 to 8 h -0.7% [-1.4,+0.1] (172) / -0.6% [-1.7,+0.4] (92); 1 h -1.5% (192) / -1.7% (100). Bets seen only 1.5 to 0.75 h before tip: -1.7% / -1.9%.
- Pairs: (12 h, 8 h) chosen on the first part; later games -0.3% [-1.5,+1.0] (74), +2.5u, against the current (12 h, 1 h) -1.3% [-1.9,-0.6] (126), -0.3u. It meets the written rule, BUT the projections are the day's last ones and already know later injury news, which flatters exactly the early looks. Three AI reviews (Gemini Pro, Gemini Flash, Particle) say the same: not enough to drop the pre-tip look. NOT CHANGED.
  Live test instead: daily_status PROP TIMING lines, projection as it stood at the moment, read at 100 BET NOW props per group.
- Scanner: 154 s per loop; price edges still open after 3 / 6 / 9 / 15 minutes: 76 / 55 / 46 / 33% (198). CHANGED (his request): wait 120 -> 60 s, about 94 s per loop; full sweep every 16 passes (~25 min, as before); waits 120 s after a crash and 180 s when a feed answers HTTP 403 or 429.
- By ET hour, no hour of the scanner stands out beyond noise; quiet hours stay.
Looks: 1 study, 78 pairs; tally ~295.

### Dec 30, 2026 daily run
J8 RE-TEST (pre-registered Dec 21; script j8_retest.py; public projections against market prices, not anyone's bets): FAIL. NBA props Dec 21-28, FantasyPros side 10-35% off the line: n=674, 51 games, won 49.0% against 48.5% in the no-vig price, +0.5 pts, by-game 90% [-1.8, +3.0]. Needed +3 with the interval above 0; about +2.3 only pays the vig.
  By gap: 10-20% -1.2 (234), 20-35% +1.4 (440), 35%+ -0.5 (97). J8 is closed: do not rerun on this source. Looks: 1 (the re-test).
  Description after the result (prompted by a Gemini critique: projections are averages, lines are middles): Over side -2.8 pts (328), Under side +3.6 pts (346) = in both halves the Under came in about 3 pts more often than priced, whichever side the projection took.
UB1 "ARE NBA PROP UNDERS UNDERPRICED FOR EVERYONE?" Written BEFORE computing. A kill-check of that leftover, on data J8 did not use for it. Not a contest idea (private repo not attached).
  Data: OddsPapi NBA prop history (papi_props), last saved look before tip, 4+ US books at the most-quoted line, points / rebounds / assists / threes, every player with minutes. No projection used.
  Measure: Under result minus the median no-vig Under price; and profit of the Under at the best of DraftKings, FanDuel, Fanatics. Parts: everything to Nov 30, 2026, then Dec 1 on. Dec 21-28 overlaps J8, so Dec 1-20 is also shown alone.
  PASS (as a lead for a paper test only): Under profit above 0 with the by-game 90% interval above 0 in BOTH parts. By stat and by line size = description. 1 look.
UB1 RESULT (prop_unders.py): FAIL. Unders win a little more often than priced, but not enough to pay the vig.
  To Nov 30: n=13,670 (380 games), Under 52.0% against 51.0% priced, +1.0 pt [+0.3, +1.8]; profit at the best of his books -2.5% [-4.0, -1.0].
  Dec 1 on: n=7,332 (178 games), +1.2 [+0.1, +2.2]; profit -2.4% [-4.3, -0.4]. Dec 1-20 alone: +0.4, profit -3.9%.
  Description: rebounds +1.7, assists +1.4, points +1.0, threes +0.3; lines 3 to 8 +1.9 (profit -1.0% [-2.7, +0.7]), under 3 +0.1. Limits: players with no name match or no minutes are left out; 1.5% or so of price is what separates the best cell from break-even.
  What it is good for: an Over starts about 1 point behind and an Under about 1 point ahead of the no-vig price, at the same listed value. Not a rule.
EXECUTION THREAD 4 READ (pre-registered: 'book moved last' CLV < 0 AND 'Pinnacle moved last' > 0, 15+ each): 17 at -1.4%, 28 at -0.7%. The second half is not met -> NO filter proposed, thread closed.
Contest: skipped (private repo not attached). Looks today: 2 (J8 re-test, UB1) plus 1 description split. Tally ~297.

### Dec 31, 2026 (night, his request): 4,805-rule screen
Script ideas_screen.py, rule in its header: choose on early games, judge once on later ones. 4,416 grid rules plus rules written blind by seven AIs. 1,689 had 100+ early bets, 394 passed early, 16 passed later. The later games were partly seen in earlier studies.
Prop survivors are one known idea (a book paying more than the other books' fair price) whose value is about zero one look later. Line survivors are moneylines better than Pinnacle. No new rule. Details are in the locked file.

### Dec 31, 2026 daily run
PR1 "DO PINNACLE MOVES PARTLY GO BACK?" Written BEFORE computing. A check on our own pricing, not a contest idea (private repo not attached): every edge is priced at Pinnacle's number a few minutes after it moved, so if basketball moves partly reverse, our edges are overstated.
  Data: tick archive (Pinnacle, NBA and men's college, spreads and totals), number adjusted for its price (0.03 a point spreads, 0.022 totals). Event: first time per game and market the adjusted number is 0.75+ away from where it was 30 minutes earlier, 60+ minutes before tip.
  Measure: from the number 5 minutes after the event to the last one before tip, signed in the direction of the move (0 = fair, minus = goes back). Average by game, 90% interval. Parts: to Dec 23, then Dec 24 on.
  PASS (= our edges need a haircut, to be proposed): average below 0 with the interval below 0 in BOTH parts and at least 15% of the move. By market and league = description. 1 look.
PR1 RESULT (pin_reversal.py): FAIL, no haircut. To Dec 23: 513 moves, 377 games, average move 1.20, later +0.07 [-0.05, +0.19]. Dec 24 to 30: 217 moves, 148 games, 1.15, later -0.01 [-0.19, +0.17].
  Description (4 cells, no correction for looking at four): NBA spreads -0.42 [-0.76, -0.08] (66, went back), NBA totals -0.07 (114), college spreads -0.06 (202), college totals +0.22 [+0.08, +0.37] (348, kept going). Not rules: 0.2 points of a total is worth about half a percent, less than the vig.
  Limits: 5-minute-old numbers, first move per game and market only, two weeks of games; games not started yet were left out.
FIRST TOTALS, DK vs FD (parked lead), interim count only: 5 finished games since Dec 30 where DraftKings' first total still stood when FanDuel posted a different one; average move toward FanDuel's number -0.4 points. 11 more not played yet. Rule stays: dead at 30 if under 1 point.
Contest: skipped (private repo not attached). Looks today: 1 (PR1) plus 1 description split. Tally ~299, plus the 4,805-rule screen.

### Dec 31, 2026 (chat, his question: why would DraftKings totals do worse than FanDuel's?)
DK1 "IS PINNACLE MORE LIKELY TO MOVE TOWARD DRAFTKINGS THAN TOWARD FANDUEL?" Written BEFORE computing.
  Data: tick archive from Dec 14, men's college totals. Event, per game and book: first time 10+ min before tip when a side is worth 2.5%+ against Pinnacle's no-vig price (0.026 a point, lines within 2 points) and still is 90 seconds later.
  Measure: gap in price-adjusted points at that moment; then how many points Pinnacle moved toward the book by tip, and how many the book moved toward Pinnacle. Also the bet's value at Pinnacle's close.
  EXPLANATION HOLDS if Pinnacle's move toward the book is larger for DraftKings than FanDuel with the 90% interval (games resampled) above 0. Description: value at the close by book, and for 2.5-4% against 4%+. 1 look. It cannot change the live rule by itself.
DK1 RESULT (dk_vs_fd_totals.py): explanation FAILS. Pinnacle moved toward DraftKings +0.55 points (59 gaps) and toward FanDuel +0.65 (89); difference -0.10 [-0.40, +0.20]. Both books moved about 0.55 toward Pinnacle.
  Value at Pinnacle's close: DraftKings +1.3% [-0.3, +3.0], FanDuel +0.6% [-0.8, +2.0]; difference +0.7 [-0.7, +2.2]. So nothing here says DraftKings totals are worse.
  Description: gaps of 4%+ kept +3.0% at both books (22 and 30), 2.5-4% about zero (+0.3% on 37, -0.6% on 59). Limits: free-feed prices, not checked at the book; two weeks.
  Tally ~301 (1 look, 1 description split).

### IR1 "HOW LONG DO TEAMMATES' PROPS STAY UP AFTER A PLAYER IS RULED OUT?" (Dec 31, 2026, his request in chat). Written BEFORE pulling any prop price around the reports.
Not a repeat: D23a-2 (official report, sides and totals: Pinnacle first 41 of 53, dead) and S4 (off-market prop gaps after a teammate is out: +0.6% [-7.7,+9.1]) looked at other bets. This is the plain bet: teammates' Points Over at the standing price.
Events: NBA official 15-minute reports, Mar 1 - Apr 12 and Oct 20 - Dec 30, 2026. Player projected 24+ minutes goes from Questionable, Probable or Available to Out, 10 min to 10 h before tip. Doubtful to Out = description only. Two players of one team in one report = one event.
Bets: every teammate (other than those out) with a two-sided Points line and 18+ projected minutes. Over at the best of DraftKings, FanDuel, Fanatics (their main line) as it stood D minutes after the report time.
Value: chance of the Over at the last price before tip, from the median of all OTHER books (line moved into points with the usual spread of a player's scoring), times the price, minus 1. Averaged by event.
MAIN: D = 2 minutes (about 1 for the report to be readable, 30 seconds for him, some for us). PASS as a lead = average above 0 with the by-event 90% interval above 0 in BOTH parts (Mar-Apr with Oct-Nov; Dec).
Also shown: D = 0, 1, 3, 5, 10, and -60, -30, -15, -5 = what a source that much faster would have been worth (an upper limit: a real source is not always first and is sometimes wrong). How much of the move by tip had happened at each time, by book.
Description: rebounds, assists, threes; Doubtful to Out; results of the bets. 1 look. A pass only leads to a paper test.
IR1 RESULT (Dec 31; inj_props_score.py; 359 games, 233 main events): FAIL. Points Over 2 minutes after the report: -0.8% [-2.4,+0.7] (Mar-Apr, Oct-Nov; 690 props, 153 events), -1.1% [-2.1,0.0] (Dec; 365, 70). No paper test on the official report.
  By time (all months): -60 min +2.2% [+1.2,+3.2], -30 +2.3% [+1.4,+3.3], -15 +2.1% [+1.2,+3.0], -5 +1.3% [+0.4,+2.2], 0 +0.8% [-0.1,+1.7], +1 -0.2%, +2 -0.9%, +5 -0.5%, +10 -1.9% [-3.0,-0.9], +30 -2.6%.
  How it moves (props that rose 0.5+ points): 14% done 15 min before the report, 25% at -5, 37% at 0, 52% at +2, 77% at +10. DraftKings still lists 57% of these a minute before, 33% a minute after; FanDuel 69% -> 52%: they take props down when the report lands.
  Rebounds -3.3%, assists -1.7%, threes -2.7%, was Doubtful -4.5% (all 2 min after). Early figures are an upper limit: they assume the news was known for certain, every price was bettable, and no bets were cut.
  Lead: a source 5-15 minutes ahead of the official report (team reporters). Next step only if such a source can be read automatically within its rules; then log times first, no bets. Tally ~302.
  Actual results (description, wide): 15 min before +3.2% [-1.2,+7.6] (53.0% of 1,090), 2 min after +1.1% [-3.6,+5.8] (51.4% of 1,055). Agrees in direction, proves nothing. (First run of this check read the rebounds column; fixed, the prices part never used it.)

### WHY1 "ASSUME THE PROP BETS WIN FOR A REASON: WHAT IS IT?" (Dec 31, 2026, his request). Written BEFORE computing.
A. Was the closing price measured wrong? Rebuild it for every NBA prop he placed from the free price history (all books, all lines, last look before tip, moved lines at full value), instead of our own late checks, which miss a third of them.
B. What sets his bets apart? Fixed list, each yes/no: Under; points; line 10+; plus price; gap 35%+; gap 50%+; 30+ projected minutes; under 26 minutes; price better than fair; one book clearly off the others (3%+); early look (6+ h); late look (under 2 h); the line moved toward us before the bet; home team; projection jumped 20%+ against his last five projections (a changed role).
C. Each one is then tested on props he never bet, with the app's rule: Jan-Apr 2026 and Oct 20 - Dec 12, 2026. A reason HOLDS if, in BOTH periods, the props with it have a positive result AND a closing value above 0 and above the props without it. 15 looks; about one may pass one period by luck. Replay projections are the day's last ones, which flatters early looks.
WHY1 first read: 5 of 15 held (plus price, 30+ minutes, price better than fair, early look, projection jumped 20%+). The strongest by result is the jump: 19-12 and 108-76.
  FOLLOW-UP, written BEFORE computing (is it only the replay's hindsight?): (D1) jump by time of the look; the last projection is honest only near tip, so the jump must still beat the rest at looks UNDER 2 h (value at close and result, Oct 20 - Dec 12). (D2) his period Dec 13 on, never used above. (D3) our own live ledger, Dec 13 on, where projection and price were saved at that moment: all NBA picks, jump against no jump. TRUST it as a paper rule only if D1, D2 and D3 all point the same way with the jump group's result above 0.
  D1-D3 RESULT: the jump is NOT trusted. Under 2 h (no hindsight) its value at close was -1.8% against -1.2% without. Live ledger (no hindsight): jump, lines 3+ and 35%+ edge 22-14, value -0.2% (36) against 80-70, -2.3% (150). His period in the replay: +2.7% against -0.1%. Same direction in two of three: best lead, not a rule.
  (D4) written BEFORE computing: do the app-rule picks win MORE than their CLOSING chance? Replay, all periods, one row per game-player-stat, chance = no-vig close moved to our line; the projection is honest here because both are as of tip. Minus the known +1 point Unders win above price. If wins minus closing chance is above 0 with the by-game 90% interval above 0 over all periods, FantasyPros adds something the closing price does not have, and 'price worse than the close' is the wrong judge for these props. Also shown at looks under 2 h.
  D4 RESULT: 1,187 app-rule props won 52.5% against a closing chance of 50.9%; after the Under effect +1.7 points [-0.7, +4.0]. Not proven, but the best estimate is positive in the two larger periods. Replay result 624-564, +3.9% [-0.8, +8.3]; positive in all three periods (+3.6, +3.7, +4.5).
  CORRECTION to earlier notes: 'placed prices 3-4% worse than the close' missed a third of the bets and scan_times.py dropped every prop whose line moved. Rebuilt on all placed props the figure is about -2% (90% above -3.5%), and for the app rule in the replay it is about 0, not -1.5%. J8's 674 props were mostly picks the full app rule would not bet, so J8 does not settle the app rule.
  Timing agrees across sources: app-rule looks 6+ h before tip +10.7% [+1,+21] and value +1.2% (Oct 20 - Dec 12, 264) against +0.1% and -1.1% later; hindsight flatters the early ones.
  Next evidence, no hindsight: app-rule picks saved live, 6+ h looks and jump picks counted apart, read at 100 each. Tally ~319 (15 reasons, D1-D4).

### LATE1 "WHY DO PROP BETS UNDER 2 HOURS BEFORE TIP DO WORSE?" (Dec 31, 2026, his question; he thinks they were waiting on injury news). Written BEFORE computing.
Source: every saved version of fp_today.json (what the app showed, and why it said WAIT, at each scan), his ledger, the official injury reports, the price history.
Each placed bet under 2 h before tip gets one label from the history: HELD FOR INJURY (shown earlier as WAIT for a questionable or newly out player), HELD FOR PRICE (WAIT for price or an old price check), ALREADY BET NOW EARLIER (he could have bet it before), NEW LATE (did not pass the rules at any earlier scan), or NO HISTORY.
  (L1) how many of each; (L2) result, value at close, and the price at first sight against the price he got, by label; early bets as the comparison.
  (L3) bigger sample, app rule in the replay, Oct 20 - Dec 30: looks under 2 h split by (a) a questionable 20+ minute teammate settled on the official report in the 8 h before, or none; (b) passed the rules at an earlier look, or only late; (c) line or price moved against our side by 2+ points of chance since the first look, or not.
HIS REASON HOLDS if most of the late bets were injury holds AND that group does worse than the other late bets in L2 and in L3a. 3 looks.
LATE1 RESULT (late_props.py; 229 saved versions of the list, 42 late bets): his reason is SUPPORTED, not fully met as written (12 of 42 late bets were injury holds, not 'most').
  L2, his bets under 2 h: held for injury 3-9; all the others 16-14 (already bet now earlier 9-10, held for price 4-2, new late 3-2). 9 of the 12 holds are from Dec 18-20, under the old strict hold rule. The price he got was no worse than at first sight (-0.3 points of chance), so waiting did not cost price. Value at close of the 12: +0.5%, so the closing price does not explain them.
  L3, replay, looks under 2 h, 752 props: questionable 20+ minute teammate 157-156 (-0.3%), none 230-209 (+3.8%): same direction, difference inside the noise. Our Overs when that teammate PLAYED: 40-52, -12.7% [-29,+5], value -2.5% [-3.5,-1.5]; when he sat 41-39. Unders when he played 36-26. In his own 12 holds the losses were mostly Unders (1-6), so the two do not match in detail.
  Passed only late or earlier too: no difference. Price moved 2+ points against us since the first look: 124-133 (-4.5%) against 260-231 for the rest.
  Tally ~322.

### TE1 "DO COLLEGE TOTALS NEED A 4% EDGE?" (Dec 31, 2026). Written BEFORE pulling or computing. The rule went live today from 41 alerts, on the rows that suggested it; this is its first outside test.
Fresh data: Odds API history, men's college totals, about 37 days of Jan 4 - Mar 8, 2026 never pulled before, looks at 10:00, 13:00, 16:00, 18:30 and 20:30 ET (leftover December credits, his OK). Older pulls (80 days with totals) are the second sample.
Bet: at each look, the best DraftKings, FanDuel or Fanatics total with a value of 2.5%+ against Pinnacle's no-vig price at the same look (0.026 a point, lines within 2 points) and 1%+ against the median of 3+ other US books; first look per game and side, 10+ min before tip.
Judge: value at the last look before tip (Pinnacle), by-game 90% interval; results as description. Groups: 2.5-4% and 4%+.
KEEP 4% if, on the fresh days, the 4%+ group is above the 2.5-4% group and 4%+ is above 0. GO BACK to 2.5% if the 2.5-4% group is above 0 with its interval above 0. Anything else = keep and say it is open. Also shown: by book, 6%+. 1 look.
TE1 RESULT (totals_edge.py; 37 fresh days, 1,480 credits; 80 older days): too few to judge, keep 4% and call it open. Gaps last about 6 minutes, so five looks a day catch few: fresh days 6 bets (+4.6%, 4 under 4% and 2 over), older days 24 (2.5-4% +0.5% [-2.1,+3.1], 11; 4%+ +2.2% [-0.5,+4.8], 13). My mistake: I should have counted the older days first, before paying for more looks of the same kind.
  Description, useful: the same gaps WITHOUT asking the other US books to agree lose: 237 bets, -2.0% [-2.7,-1.2]; 4%+ -2.7% (84), 2.5-4% -1.6% (153). DraftKings -3.6% (49) and -4.7% (39), FanDuel -0.4% (96) and +0.4% (37). So the agreement check is what protects the rule, and a DraftKings total that only Pinnacle disagrees with is a bad bet. This goes against DK1 (free ticks, no agreement check, DraftKings +1.3% on 59): DraftKings is open again, not settled.
  The totals data stay in odds-data oddsapi_tot/ for later studies. Tally ~323.

### SOG1 "WHEN DOES THE OPENING NHL SHOTS PRICE PAY?" (Jan 1, 2027, his request). Written BEFORE computing.
Data: ESPN's free DraftKings first and last price, Oct 7 - Dec 30, 2026; our projection (chosen on 2023-25 games only). Value = the bet at the first price against DraftKings' last no-vig price (Shin). When the line moved, the last price is turned into an expected shot count and then into a chance at our line. Rows whose last price is stamped after puck drop are left out of the value and kept in the result.
Base rule, already running on paper: half trust in our number, 2%+ edge, price within 190, gap to market at most 18 points, one bet a player. Its two settings were picked on all of these dates, so the later period is not fully clean: say so.
Cuts, chosen on games before Dec 15, judged once from Dec 15: minimum edge 2/4/6%; side; line 1.5 / 2.5 / 3.5+; forward or defenseman; home; back-to-back; power-play share. About 15 looks. A cut wins only with 200+ early bets, and on the later games 100+ bets, value above 0 with its by-game 90% interval above 0.
Also by-game intervals for the result, and the same bet made at the LAST price (does the edge survive to puck drop?).
SOG1 FOLLOW-UP, written after the first read and BEFORE computing these:
(H1) hindsight: the backtest projection knows which teammates were missing that night; at the first price nobody does. Redo with the projection that ignores teammates. (H2) settings never fitted on these prices: the near-game rule's 45% trust and 3.2% edge, on all dates. (H3) when does the price change last, for the bets: share already final by 7 AM ET, and value and result by that split.
The signal is real only if H1 and H2 both keep value above 0 with the interval above 0.
SOG1 RESULT (sog1.py, sog2.py; 9,626 prices, 589 games): the rule holds at the first price. Early 425-300, +10.6% [+4.6,+16.3], value vs last price +2.2% [+1.7,+2.8]; from Dec 15: 55-40, +7.8% [-7,+24], value +4.2% [+2.6,+5.8] (n=61 with a usable last price). At the LAST price the same rule is worth -6.9%: the edge is only in the first price. Blind bets lose 5 to 9%.
  H1 (projection that does not know who sits out): 593-424, 58.3%, +9.9% [+4.8,+14.7], value +1.8% [+1.3,+2.3]; from Dec 15 87-64, +6.7% [-5.5,+19], value +2.6% [+1.3,+3.9] (n=96). H2 (settings never fitted on these prices): value +6.2% [+4.5,+7.7] (n=69), 68-46. Both pass.
  No cut beats the plain rule on the later games with 100+ bets, so no cut is used. Mostly Unders (9 of 10). Open question: how long the first price lasts -> SOG2. About 20 looks.

### PROP2 "DO OTHER OPENING PROP PRICES PAY TOO?" (Jan 1, 2027, his request). Written BEFORE computing; only the list of markets was seen.
Data: ESPN's free feed, DraftKings first and last price, two-way markets only: NHL (Oct 7 - Dec 31), NBA (Oct 20 - Dec 31), NFL (Sep 3 - Dec 31). Anything stamped after the start has no usable last price (most NBA rows), so the RESULT leads there. Shots on goal are left out (SOG1).
Simple rules at the first price, per market: blind Over, blind Under, plus-price side, and OWN: the player's own average from earlier games this season (half-life 12 games, at least 8 games, 4 in the NFL), turned into a chance with the spread seen in earlier games of that market, 35% trust in it against 65% in the price, 3%+ edge, price within 190, one bet per player and market.
Choose on games before Dec 10: result above 0 with 100+ bets, and value above 0 where there is a usable last price. Judge once from Dec 10 on: 100+ bets, result above 0 AND value above 0 with its interval above 0 (NBA without a last price: lead only). Every market x rule counts as a look; about 30 markets x 4 = 120, so one or two will pass the first step by luck alone.
PROP2 RESULT (prop2.py; 597 NHL and 506 NBA games, 72 looks): NOTHING passed the first step. No market and rule had both a positive result on 100+ early bets and a positive value against the last price. NHL points -7.4%, assists -7.2%; NBA points -5.9%, threes -4.6%, rebounds -3.7%. NBA steals +17.8% early (155), -21.0% later (74): luck. A player's own average does not beat DraftKings' first price, so the shots result comes from the better projection (attempts, ice time, opponent), not from first prices being soft in general. NFL: see below.
  NFL in PROP2: the free feed has lines but no prices, so no price test is possible; not run.

### RINK1 "DO SOME ARENAS COUNT MORE SHOTS?" (Jan 1, 2027; the run's one new idea, free think). Written BEFORE computing.
Official scorers differ by arena (published: arXiv 1412.1035), and our shots projection has no arena term. Factor = shots counted / shots projected, both teams, in that arena's earlier games from Oct 2025 on, pulled toward 1 with K projected shots. K from {300, 1000, 3000}, chosen on Jan - Apr 2026 by log loss; scored once on Oct 7 - Dec 30, 2026 (players projected 1.2+). WORKS if log loss improves with its by-game 90% interval above 0. Visitors shown apart (the home side's own rate already carries half of it). 3 variants, 1 look.
RINK1 RESULT: FAIL. K 3000 chosen; on 13,953 player games in 2026-27 the log loss got worse (-18.6e-5 a player [-37, -1]); factors run only from 0.98 to 1.02. Dropped, no more variants. Tally: about 323 + 20 (SOG1) + 72 (PROP2) + 4 (RINK1).

### SOG2 "CAN HE REALLY GET THE OPENING SHOTS PRICE?" (Jan 1, 2027). Written BEFORE seeing the data.
Data: OddsPapi price history with times (free), DraftKings, FanDuel, Fanatics, games Nov 20 - Dec 30, 2026; our projection without teammate knowledge; same rule as SOG1 (50% trust, 2%+, price within 190, gap at most 18 points). Value = against the same book's own last no-vig price before the scheduled start.
  (T1) when each book posts its first shots price (ET, hours before the start). (T2) the rule applied to the price STANDING at 7:00 AM, 9:00, 11:00 AM, 1:00, 3:00, 5:00 PM ET, and at the first price seen: bets, result, value. One bet per player per book. (T3) minutes until a picked price gets worse. (T4) the DraftKings pick at FanDuel and Fanatics at the same moment: same line listed? price the same or better?
BETTABLE if the price standing at 7:00 AM or 9:00 AM ET (he is awake 7 AM to 11 PM) still has value above 0 with the interval above 0 on 100+ bets at DraftKings or FanDuel. If only the first price pays and it is posted in the night, it is not a phone-alert bet. 7 times x 3 books = 21 looks.
SOG2 RESULT (sog2_times.py; 295 games): the first price is confirmed with real times (DraftKings 228-166, +9.6% [+1.7,+17.1], value +1.6% [+0.8,+2.3], n=385; from Dec 15 value +2.7% [+1.3,+4.0], n=141), but it is posted around 3 AM ET (1 to 6 AM in 270 of 295 games). Standing at 7:00 AM the value is -0.1% [-0.9,+0.7] (259), 9:00 AM -2.0%, 11:00 AM -3.1%, afternoon -5% to -6%. Half of the picked prices got worse within about 2 hours. Fanatics' first price (9 to 12 AM) -0.9% [-1.9,+0.2] (231). FanDuel has no Over/Under shots market in this source. NOT BETTABLE in waking hours by the written rule.
  FOLLOW-UP written BEFORE computing, 3 looks, DraftKings at 7:00 AM, same value test, needs 100+ bets and the interval above 0: (F1) the near-game settings (45% trust, 3.2%+); (F2) base rule with a 4%+ edge; (F3) players whose FIRST price appears at 7 AM or later, bet at that first price (base rule).
  FOLLOW-UP RESULT: F1 18 bets, too few. F2 (4%+ at 7:00 AM) 67-44, +16.7% [+2.5,+31.0], value +1.1% [-0.1,+2.3] (n=108): misses the written bar by a hair, so a LEAD, not a pass. F3 late first prices: value -0.8% DraftKings (68), -1.4% Fanatics (202): no. No more looks on these dates. About 24 looks in SOG2.
  KILL-CHECK (from the AI critiques: 2 Gemini and 6+ free models; all said the same: same-book close is a weak judge, settings picked on overlapping dates). Written BEFORE computing: value of the same DraftKings bets against FANATICS' last no-vig price, interval by DAY instead of by game. The 7 AM 4%+ lead is dropped if that value is below 0.
  KILL-CHECK RESULT (sog4_judge.py): survives. Against Fanatics' last price, by day: first price 2%+ +1.6% [+0.9,+2.3] (386), 7 AM 4%+ +1.3% [-0.0,+2.6] (110), from Dec 15 +2.2% [-0.8,+4.5] (43). So it is not DraftKings correcting itself only.
  PAPER TEST added to auto/nhl_sog.py (arm 'seven', free feed, 0 credits, no alerts): price still up at about 7:25 AM ET, 4%+ edge, one look a day. Read ONCE at 150 graded: works only if the average value is above 0 with its by-day 90% interval above 0. Dead at 75 if the average value is 0 or less. No setting changes before that.

### SOG5 "IS THE EARLY HOCKEY SHOTS EDGE THE SAME AT OTHER BOOKS?" (Jan 1, 2027, his question). Written BEFORE seeing the new books' data.
Same games and projection as SOG2. BetMGM, Caesars, BetRivers, Pinnacle (Over/Under) at: first price, 7:00, 9:00, 11:00 AM, 1:00 PM ET, and first price only when posted at 7 AM or later; 2%+ and 4%+ edges. FanDuel 'N+ shots' (Overs only) at the same moments, market = DraftKings' no-vig price then, moved to FanDuel's number.
Judge: value against DraftKings' last no-vig price before the start (one judge for all books), by-day 90% interval. USABLE only if a waking-hours group (7 AM or later) has 100+ bets and its interval above 0. Up to 60 looks, so one pass could be luck: a pass means a paper test, not a bet.
  KILL-CHECK for BetMGM, written BEFORE computing: the same bets priced 5 minutes after the price was first up (or 7:05 AM), if still offered; and from Dec 15 on apart. Also: why BetRivers gives no Over/Under pairs.
SOG5 RESULT (sog5_books.py, sog5_hold.py; 295 games, judge = DraftKings' last price): the early edge is NOT the same everywhere.
  BetMGM PASSES the written bar in waking hours: posts 3 to 9 AM ET (7 AM or later in 105 of 295 games). At 7 AM +1.1% [+0.4,+1.8] (199), 131-106; first price when posted 7 AM or later +3.4% [+2.3,+4.6] (138), 92-84. Five minutes later still +1.0% [+0.1,+1.7] and +1.4% [+0.4,+2.5]. But the results are about break-even (+3.5% at 7 AM, -2.1% late posts, -6.9% after 5 minutes; all ranges include 0). By 9 AM -1.0%, 11 AM -2.5%.
  Pinnacle: no value at any time (first -1.2%, 7 AM -1.8%). DraftKings and Fanatics as in SOG2. Caesars: 41 games, too few. FanDuel 'N+ shots' Overs: value +3.7% at 7 AM but 34 bets in 41 days, too few. BetRivers: this source has only its Overs, so the Unders we want cannot be checked; it posts mostly 7 to 10 AM ET.
  About 60 looks, so a pass = candidate for a paper test, which waits on his yes (BetMGM is not one of his books; needs Odds API credits, estimated up to 20 a day).

### Jan 1, 2027, second daily run
contest idea 0101-c1, private: FAIL. contest idea 0101-g1, private: dropped before testing. FIRST TOTALS, DK vs FD (parked lead): closed, too few cases.
Tally: ~419 + 3 (rule, one description cut, one control) = ~422 looks, plus 60 tuning settings on earlier seasons and the 4,805 screened rules of Dec 31.
  PAPER TEST (his yes, Jan 1): BetMGM and BetRivers morning shots, SOG5 rule unchanged (2%+), 7:25 AM ET and 8:25 when a book had no prices. Value against DraftKings' last price. Each book: dead at 50 graded if average value <= 0; at 100 it passes only with the average above 0 and its by-day 90% interval above 0.

### BOOKS2 "WOULD BETMGM OR BETRIVERS PAY MORE ON THE BETS HE ALREADY MAKES?" (Jan 1, 2027, his request). Descriptive, no rule.
more_books.py, free data. All NBA props we logged (295 with a price at the time): same line at BetRivers 228, pays more 70, +0.72% a bet if the better price is taken; BetMGM 127 / 30 / +0.23%; Caesars 220 / 33 / +0.19%. Men's college totals (38 alerts): almost never better, because we only bet when his book is the one that is off. Whole NBA prop market (417 games, 2 h before tip): BetMGM beats the best of his three on 26% of shared lines, BetRivers 24%, Caesars 12%, but is about 2.2 to 2.5% lower on average, so it helps only when comparing prices. Snapshots can be up to 2 hours old.

### Jan 2, 2027, daily run
contest idea 0102-c1, private: FAIL. contest idea 0102-g1, private: dropped before testing.
Winter-break crowds (men's): not tested. No study against the closing spread found; attendance pages that were named do not allow automated reading.
Tally: ~445 (handoff note, end of Jan 1) + 3 (1 look, 2 controls) = ~448 looks, plus 9 tuning settings on earlier seasons.
