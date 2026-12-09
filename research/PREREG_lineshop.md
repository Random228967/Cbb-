# Pre-registration: line-shopping vs. market median (written 2026-12-09 ~06:00 UTC, before collecting the test data)

## Why
On ESPN multi-book data (2019-20 .. 2023-24 seasons, 5-8 books/game), betting a book whose line was
>= 1.5 points better than the median of the OTHER books (price >= -115) was positive in every stage:
spreads at close: build +22.9% (n=686), screen +5.1% (n=543), holdout +8.4% (n=797);
totals at close: +9.5% / +4.8% / +3.8%.
The 1.5-point cutoff was chosen after looking at pooled data, and the 2019-20 numbers are implausibly
high (likely stale feeds), so this needs a clean test on data never examined.

## Test data (not yet downloaded at time of writing)
SportsbookReview per-book opening and latest lines (BetMGM, bet365, DraftKings, FanDuel, Fanatics,
BetRivers, Caesars), NCAAB, seasons 2024-25, 2025-26, and 2026-27 through 2026-12-08.
(2023-24 SBR data is also collected, only to cross-check against ESPN; it is NOT part of the test.)

## Rules (fixed now)
- Line = each book's latest (closing) line; a second run uses opening lines and is reported separately.
- For each game and book: median of the other books' lines on the same market (need >= 3 other books).
- Spreads: bet the side whose line at that book is >= 1.5 points better than the median, price >= -115.
- Totals: same, over/under, >= 1.5 points.
- One bet per game-side: largest gap, then best price. Pushes excluded. Graded at the book's own price.
- Data-integrity filters only: drop |spread| > 60, totals outside 90-220, prices beyond +/-1000,
  lines more than 6 points (spreads) / 10 points (totals) off the median (data errors), games without final scores.
- Variants reported: (A) any book, (B) DraftKings only.

## Success criterion
Primary: pooled spreads+totals at close, any book: ROI > 0 with one-sided p < 0.05 (game-clustered bootstrap).
Secondary: each market and the DraftKings-only variant reported regardless of outcome.
If the primary test fails, the strategy is reported as not confirmed. No re-tuning of the cutoff on this data.

## RESULT (run 2026-12-09 ~06:00 UTC, exactly as pre-registered)
- PRIMARY (close, any book, spreads+totals, seasons 2024-26): n=2,362, 54.0%, ROI +2.54%, 95% CI [-0.8, +5.9], one-sided p=0.068 -> NOT CONFIRMED at p<0.05.
- Spreads +2.1% (n=830), totals +2.8% (n=1,532). By season +1.5% / +2.7% / +12.7% (n=121, 2026-27 to date).
- DraftKings-only at close: -6.0% (n=513).
- Openers (secondary): any book +1.2%; DraftKings-only +7.2% (n=1,186, p=0.006) but books post openers at different
  times, so other books' openers can carry information DraftKings did not have yet; treat as unconfirmed.
- 2023-24 SBR cross-check (not part of the test): +4.9% (n=3,145), consistent with ESPN.
- Reading: positive in every dataset, shrinking over time (+8.4% -> +4.9% -> +2.5%). Forward test (shop-v1) continues.

---
# Pre-registration 2: fade the public (written 2026-12-09 ~06:05 UTC, before collecting consensus data)
Data: SportsbookReview consensus pick percentages (gameView.consensus) for NCAAB, seasons 2019-20 .. 2026-27.
Rule: bet AGAINST the side with >= 70% of spread picks (and separately >= 80%), at DraftKings' closing spread and price;
same for totals (fade over/under >= 70%). Graded at DraftKings' price. Pushes excluded.
Stages: build 2019-21, screen 2022, holdout 2023-26. Success: ROI > 0 in all three stages and holdout one-sided p < 0.05.

## RESULT 2 (2026-12-09 ~06:15 UTC): fade the public -> FAILED
SBR consensus exists from 2021-22 on (so build = 2021 only). Fading spread sides with >= 70% of picks at DraftKings' close:
build -5.3% (n=592), screen -5.8% (n=784), holdout -4.5% (n=2,087). Totals >= 70%: -31% / -1.7% / -7.1%. >= 80%: -2.4% (spreads), -6.8% (totals).
Losing in every stage; no edge from fading SBR consensus picks.
