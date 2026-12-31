# Small-conference spreads (MEAC included): rule written before any result
Dec 31, 2026, his request. Paper only: no bets, no alerts, no Odds API credits. Same ratings as the totals test (`auto/smallconf.py`), nothing refitted.

**Already known:** on Dec 23 the same ratings at 2+ points off the opening spread went 157-166 in 2025-26. So 2025-26 is not fresh data for spreads.

**Number:** our home margin from final scores (weight 1) and past DraftKings closing spreads (weight 5), 30-day half-life, 90% of last season kept. A game uses only games played two or more days earlier. Injuries are in it only through past lines.

**Pick:** conference game in a small conference (average closing line in that season's non-conference games through Dec 31 is below the median conference), both teams with 5+ games, our margin 3+ points off DraftKings' opening spread. One pick a game, at the opening price.

**Win chance:** Phi(share x gap / SD). Share of the gap that shows up in results, and SD, are measured on 2024-25 and earlier only.

**Test:** 2025-26 and 2026-27 so far, read together, judged by all four:
1. Points gained by DraftKings' close average 1.0 or more, 90% range above 0
2. Profit at the real opening prices
3. Our log loss beats the market's no-vig price
4. Win rate above break-even at those prices

**Also shown, not used to choose:** 2024-25, MEAC alone, the 2+ cut (to match Dec 23), totals at 3+ (to check the code), a point worse than the opener, and Pinnacle or saved 9 AM prices where they exist.

**Live paper test:** first DraftKings spread the watcher sees, same 3+ gap and 5+ games. Read at 100 graded, separate from totals. Runs whatever the backtest says, because he asked for both. Real money needs all four above on the paper picks, and his yes.
**Counts as one new idea.** No other cut will be tried.
