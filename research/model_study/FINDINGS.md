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
