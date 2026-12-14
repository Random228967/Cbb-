# How lines are made — testable mechanics (started Dec 14 2026)

Sources are public; every claim here is a lead until our own data confirms it. "Our data" lines say what we measured.

## Pinnacle (market maker)
- Automation first, bettors second. Pinnacle's trading director: "the core of the market has to be from the machines"; punters
  "play a big role in the high-level markets, like the NFL, the NBA..." where models "might not pick it up as fast"; low-tier
  markets are model-only because there are too many games to cover by hand. [SBC News, 2021](https://sbcnews.co.uk/gambling-tv/2021/11/08/marco-blume-punters-play-a-role-in-high-level-markets-but-coding-predominates/)
- Bettors are paid "consultants": sharp bets reveal information, models update. Early in a season one bet can move a line ~3%;
  late in the season the same bet moves it 0-0.1%. Bayesian methods dominate. A new market starts with a model, sharp action
  exposes wrong assumptions, repeat. [DataCamp podcast, Marco Blume](https://www.datacamp.com/podcast/data-science-gambling-and-bookmaking)
- Limits rise toward the start (EPL example: £2,000 at open, £5,000 the day before, £20,000 on game day, £50,000 an hour before).
  Low limit/high vig = low confidence; the close is "the best estimate we have".
  [limits and vig guide](https://pod-mu.vercel.app/guides/market-limits-and-vigs-what-are-they-and-why-are-they-important)
- Openers are a "jumping off point"; bettors, not oddsmakers, ultimately set the number; books move to split or drive away sharp
  action and ignore large recreational bets. Other books open near the existing market to avoid being arbitraged.
  [Circa: How lines are set](https://www.circalasvegas.com/?p=565)
- Line moves overreact (negative autocorrelation of changes) in MLB data at four books; forecasts do not reliably improve toward
  the start. [Management Science, "Inefficient Forecasts at the Sportsbook"](https://pubsonline.informs.org/doi/fpi/10.1287/mnsc.2022.00456)
- CLV is a weak profit guide unless it exceeds the margin; in NBA moneylines only the top CLV decile made real money.
  [Karl Whelan, "The Truth about Closing Line Value"](https://www.karlwhelan.com/?p=2595)

**Our data (Dec 14, NCAAB spreads, Odds API first -> last snapshot, n=2,460):** Pinnacle's move = ~0.5 x (US median - Pinnacle)
+ ~0 x (our score model - Pinnacle). In college basketball Pinnacle's early number closes about half of any gap with the US books,
and already contains everything a score model knows. Pinnacle-only edges die because Pinnacle moves to the US books; AGREE works
because both anchors agree. (research/ownline/pin_dissect.py) Robustness: with |gap| <= 3 pts the slope is 0.50 / 0.56, and when
Pinnacle moves it moves TOWARD the US median 68% (train, 569 games) / 74% (holdout, 265) of the time. Caveats from the AI red team:
the first snapshot (~9 h before tip, 10 AM ET) is not Pinnacle's true open, and both could be following a third market maker
(Circa/Bookmaker); the tick collector's minute-level timeline is the test of who really moves first.

**Our data (Pinnacle archive, Dec 10-14, games whose last line was seen < 1 h before start):** Pinnacle opens NCAAB spreads at a
$500 max stake (~16 h before tip) and closes at ~$3,000; mean open->close move 0.74 pts, 40% move 1+ pt (n=130). NBA $3,000 -> $20,000,
mean move 0.96 pts (n=27). NHL $1,875 -> $7,500, puck line almost never moves. NFL $20,000 -> $100,000. The NCAAB open is a low-
confidence draft by Pinnacle's own limit signal.

## US retail books (DraftKings, FanDuel, Fanatics, Caesars, BetRivers...)
- Mostly copy the sharp consensus via data feeds and trading teams, add margin, shade for local liability and promotions (AI research
  summary with Circa/Unabated/Don Best sources; uncertain on specifics of each book's feed contract).
- **Our data:** the DK/ESPN BET opener moves toward our score model 61-64% of the time when they differ by 3+ pts (screen + holdout),
  ~1.1 pts on average, but betting the opener on that still lost to the vig (O4). The close is efficient vs a score model (O3).

## Derived markets (halves, team totals, alt lines, props)
- Generated from the main line (e.g. 1H total ~ a fixed share of the full total, props from team totals x usage). Weak spots named
  by several AIs: non-linear game scripts (late fouling, garbage time), pace asymmetry, injury news, alt-line pricing.
- **Our data (Dec 14, 2023-27, ~16k NCAAB + 2.7k NBA games):** the NCAAB 1H share of the total RISES with |spread| (46.7% in close
  games -> 48.2% in blowouts), and US books already price it (2026-27 DK 1H total slope on |S| 0.040 vs actual 0.044; DK 1H spread
  0.557 x full spread vs actual 0.552). No lazy flat split; our derived 1H lines found no edge (D1-D4).
- **Data trap:** SBR's historical 1H "current" lines are IN-GAME lines for older seasons (corr with the actual 1H total 0.86-0.91);
  only its 1H OPENING lines and recent seasons are pregame. The tick collector now records pregame 1H lines going forward.
- **Alt lines (5 games, Dec 14):** at DK/FD, bought points cost about the same hold as the main line (NBA slightly less), sold points
  far more. Paper test running on AGREE picks.

## Open questions
- Does Pinnacle's limit tier (logged by the tick collector) mark when its line becomes trustworthy, and do US books lag more after a
  limit-tier change? (Gemini)
- Can the 3-min timeline predict Pinnacle's close (it moves ~half toward the US median)? (Nemotron)
