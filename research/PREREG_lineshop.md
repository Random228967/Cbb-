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
