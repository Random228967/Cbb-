# Scouting log (new sources, AIs/agents, angles). One dated entry per run. Every 7th run: review, drop search methods that find nothing.
Format per source: link | covers | history | update speed | terms for automated use | before the line moves? | sample pulled? | verdict.
Search-method tally (method: runs tried / useful finds): web search 'open-source model + tracked record': 3/2 | ask Gemini for sources: 3/1 | OpenRouter free models: 4/1 (Dec 29: particle-ai/particle-1 answered usefully; Nemotron, Gemma, Intellect, Flint still fail)

## 2026-12-23 (run 1 of this log; earlier scouting lives in FINDINGS.md / EXPLORATION_LOG.md, e.g. E1-E4 NBA experts, Dec 22 NCAAW local news)
NEW FREE SOURCE (usable): Talisman Red women's college ratings + game predictions | talismanred.com/ratings/whoops/predictions.shtml (+ wbb_rankings.txt) |
  every D1 NCAAW game, predicted home margin + total, 3 days ahead | history: only upcoming games on the page ("printable predictions for any day" links, not yet
  checked for past days) | updates daily (rankings "through games of Monday 21 Dec" on Wed morning) | terms: "If you would like the original text file, here it is,
  help yourself! (Just please give credit to the site.)" -> automated use OK with credit; robots not blocking | posted up to 3 days before tip = before DK's
  NCAAW opens | SAMPLE PULLED Dec 23 via probe (rows parse). Author: Indiana University atmospheric-science faculty; men's 2021-22 picked 71.6% winners vs 72.7% Vegas open.
  BUILT: auto/ncaaw_talisman.py inside ncaaw-model.yml (~4 fetches/day, test-only) -> research/ncaaw/talisman.json (first/last prediction per game, timestamps).
  NEXT: once 100+ games have DK open + close, test (pre-register first): does |TR - DK open| >= 3 pts with TR and our W2 model on the same side beat the close?
CHECKED, NOT USABLE: The Analyst (Opta) NCAAW predictions page = JS-loaded, no rows in the HTML; terms at statsperform.com -> skip.
  Nate Silver COOPER college ratings (natesilver.net) = men's, likely paywalled; not pursued (we have Pinnacle for men's).
AIs: Gemini 3.8 Flash (search) critiqued D23a: ESPN feed is a batched aggregator; 3-min ticks alias fast moves; stale DK/FD numbers partly phantom. Sources it named
  (leads, unverified): official NBA injury report (claims it drops at :15/:45 past the hour), team X/Instagram lineup graphics, student media at shootaround,
  school SID game notes PDFs, Her Hoop Stats. OpenRouter free models: NONE answered (Nemotron 3 Ultra + Flint timed out at 150 s; Gemma 4 + Intellect 4 rate-limited). Try 'all n=8' or an early-morning run next time.
TONIGHT'S ANGLE (epidemiology "reporting delay"): how late is the public injury feed vs the market? ESPN is ~55 min behind Pinnacle (60 of 67 moves came first).
  Market does not miss it. The angle only pays with a faster, self-timestamped source.
WHAT FAILED: ESPN injury feed as a timing signal (D23a).
NEXT ANGLES (rotate): NHL travel/back-to-back goalie (have DailyFaceoff), NCAAW SID game notes timing, college officials (NCAAB), arena altitude for NCAAW.

## 2026-12-24 (run 2)
AI PROJECTS: psyduck-model | codeberg.org/mck10/psyduck-model | men's college model on Torvik + ESPN | its own walk-forward test, 11,507 games of 2025-26: average miss 9.05 vs 8.87 for the closing line and 8.94 for the
  opener; 50.4% at edge 2+ | no licence stated | verdict: honest and does not beat the line; nothing to borrow except its month-by-month home edge.
  WagerLab model-aggregator | github.com/agileai/model-aggregator | averages 50+ public models from ThePredictionTracker against the line (NFL, CFB, NBA, NCAAB) | no dated record -> not usable as evidence.
LEADS FROM GEMINI (not opened, NOT verified): thepredictiontracker.com basketball results (many public models graded vs the line, large samples); deephayer.com/projects/chalkiq (1,672 college games, says it logs closing-line value).
  Next run: find both through web search (direct links need his approval in a scheduled run), pull a sample, read the terms.
FREE DATA (working): official NBA injury reports, a PDF every 15 minutes, now archived daily to odds-data inj_hist/ (Nov 1 on). nbainjuries (PyPI, MIT) reads the same reports from 2021-22 on, if a longer history is ever needed.
COLLEGE AVAILABILITY REPORTS: Gemini lists Big Ten, SEC, Big 12, ACC, A-10 (night before + ~90-165 min before tip) and says all bar automated reading -> matches Dec 23; by hand only.
AIs: Gemini 3.8 Flash answered (1 call). On news timing it repeats our D23a result: the price is gone within minutes. OpenRouter: none answered (404, two rate-limited, one timeout), second day running -> try once more, then drop.
TONIGHT'S ANGLE (schedule quirk): NHL holiday-break travel ban. Gemini said visitors may only fly on game day (Dec 27); a schedule check shows play resumes Dec 26 this year. Too few games -> dropped untested.
WHAT FAILED: contest and GitHub sweep (private repo not attached); OpenRouter.
NEXT ANGLES: arena altitude for women's college, college officials, NHL backup goalies.

## 2026-12-25 (run 3)
NEW LEAD: inspectorgad/ncaawbb | github.com/inspectorgad/ncaawbb | women's college model (Torvik 50%, Warren Nolan 30%, own rating 20%; home edge 2.6, typical miss 12 points) | locks its predictions daily in site/data/history/predictions.json,
  so they are dated and checkable | no licence shown, no accuracy published yet | its log was not opened (other GitHub repos are outside this run's access) -> read the log in the Sunday GitHub sweep once the private repo is attached.
  Compare on margin error against the DK close before borrowing anything; it could be a third independent women's number next to W2 and Talisman Red.
FOUND, NOT READ (GitHub pages rate-limited or failed twice): colbymechem05/The-Mech-Model (men + women, claims a logged record vs Vegas), willyjo423/cbb-forecast, dsrackler17/EdgeDeskSports PR 755 (women's pregame forecasts).
CHECKED: macfax.usu.edu/validation = no accuracy numbers, no downloads. Yesterday's leads: thepredictiontracker.com basketball and chalkIQ did not come up in web search -> not reachable from a scheduled run, dropped unless he opens them.
AIs: Gemini 3.8 Flash answered (1 call): no published edge for altitude, holiday rust or empty student sections. Its backtest numbers (e.g. road teams Dec 25-Jan 3 49-51%, ~1,200 games) came with no usable source -> NOT evidence.
  It suggested OddsPortal for women's openers (terms not checked). OpenRouter: 404, two rate-limited, one timeout.
TONIGHT'S ANGLE (arena conditions): altitude home courts. The men's market already gives these teams about half a point to a point extra (kenpom.com/blog/mining-point-spread-data-home-court-advantage/); raw effect in kenpom.com/blog/how-much-is-air-worth/ (small samples).
WHAT FAILED: contest and GitHub sweep (private repo not attached), OpenRouter, both Dec 24 leads.
NEXT ANGLES: college officials, NHL backup goalies, women's teams on long holiday layoffs.

## 2026-12-26 (run 4)
AIs/MODELS READ (project pages, stored copies; code not run):
  bviolino93/CBB-model PR 1 | men's own-rating line, 37,824 games 2019-26 | average miss 9.64 vs 8.86 for the close; gap rules win 49-51%; best cell (Nov and early season, 4+ gap) 52.3% held out, below break-even | no licence shown | verdict: honest, supports our ruled-out own-line ideas.
    Useful: it says ESPN's core odds API has lines for 99% of D1 games 2019-26 (free; we already use ESPN lines).
  coreyw7/CBB-predictor | tuned Elo 70.8%, log loss 0.557 on 22,698 held-out games | no comparison with the closing line yet | nothing to borrow.
  NBA-Betting/NBA_AI | MIT code, data for personal non-commercial research | live record of pre-tip predictions vs the closing line; its own words: "No model beats the closing line" | the closest thing to an honest NBA scoreboard; numbers are on its dashboard, not read.
  danmikel1 nbaBetlab | claims 370-283 (56.7%), not said if live or backtest, no closing-line result | not evidence.
  LLM-SoccerArena (arXiv 2607.24573) | best AI 0.497 Brier 2 h before kickoff = same as the bookmakers; web search helped (0.535 -> 0.512), averaging AIs barely did (0.005) | verdict: AIs asked for picks match the market, they don't beat it. Use them for news and critique only.
FREE SOURCES: no new one. RefMetrics lists college crews, but Gemini says its terms bar automated reading (terms not opened) -> not used.
AIs ASKED: Gemini 3.8 Flash, 1 call with search. Its ArchetypeNBA project could not be found by search -> unverified. OpenRouter not tried (failed 3 days running; review ~Dec 29).
TONIGHT'S ANGLE (officials): college referee crews, see EXPLORATION_LOG. Dropped: no lead time, no evidence against the close.
WHAT FAILED: contest and GitHub sweep (private repo not attached).
NEXT ANGLES: NHL backup goalies, women's teams on long holiday layoffs, how far FanDuel's first NBA number follows DraftKings'.

## 2026-12-27 (run 5)
AIs/MODELS READ (project pages, stored copies; code not run):
  jaredpatchett/WCBB-Model (PitchEdge) | github.com/jaredpatchett/WCBB-Model | WOMEN'S college ratings from SportsDataverse box scores | walk-forward 16,466 D1 games 2023-26: margin miss 9.73, total miss 12.90, winner 76.7% | no closing-line result yet;
    says it keeps dated logs (logs/predictions_log.jsonl), not opened | no licence shown | verdict: about the same miss as our own women's rating on all games (9.77 in 2024-25, a different game set); possible third opinion, nothing to borrow yet.
  NJP0/NCAAB-Model | men's, 45,159 games 2019-26 | margin RMSE 11.39 vs 11.34 for the close, totals 16.85 vs 16.65; its own words: "not better on spreads or totals"; moneyline value bets lost at every threshold | verdict: agrees with our ruled-out own-line ideas.
FREE SOURCES: no new one.
AIs ASKED: Gemini 3.8 Flash, 1 call with search. No published evidence that US books overshoot on injury news, or that women's teams are mispriced after a holiday break. It again named NBA_AI (already logged).
TONIGHT'S ANGLE (schedule quirk): teams back from long breaks. poolgenius.teamrankings.com (men's 2021 Covid pauses): ATS 42.6% after 10-14 days off (n=47), 46.4% after 15-21 (n=83), 42.3% after 22+ (n=52). Small, illness mixed in, men's only -> not evidence for holiday breaks. Dropped.
PAPER: "Inefficient Forecasts at the Sportsbook" (Management Science, 3,681 MLB games, 4 books): line moves tend to partly reverse. Baseball only; a lead for the spring, not for basketball.
WHAT FAILED: contest and GitHub sweep (private repo not attached). OpenRouter not tried (review due ~Dec 29).
NEXT ANGLES: NHL backup goalies, MLB move reversals (February), how fast FanDuel's first total follows DraftKings'.

## 2026-12-28 (run 6)
AIs/MODELS: matt-hardman15/sparvi-site (men's college) | found by search and named by Gemini | Gemini says 810 pre-game forecasts Nov 26 - Dec 23, average miss 9.4 vs 9.1 for the closing line | NOT verified (GitHub page reads were rate-limited) | if right: honest, not sharper than the close.
  hburgoyne/nocap-sports, willyjo423/cbb-forecast, coreyw7/CBB-predictor PR 3 (live 2026-27 record) | found, not read (rate-limited) | read in the next sweep.
FREE SOURCES: no new one. sharpfootballanalysis.com same-game parlay page: one 3-leg NFL slip priced at six books (DK +525, Fanatics +510, FanDuel +446 against about +700 to +714 for the legs multiplied). One slip, legs related, day not given.
AIs ASKED: Gemini 3.8 Flash, 1 call with search. It called our boost formula wrong; checked: at fair odds win chance x payout = chance of losing, so the two formulas are the same. No closing-price study of NHL backup goalies found.
TONIGHT'S ANGLE: NHL backup goalies. Only an Action Network opinion piece without returns or line data -> dropped; our own small paper test continues.
OpenRouter: not tried (review due ~Dec 29).
WHAT FAILED: contest and GitHub sweep (private repo), GitHub page reads (rate limit).
NEXT ANGLES: the four unread projects above, MLB move reversals (February), how fast FanDuel's first total follows DraftKings'.

## 2026-12-29 (run 7, with the 7-run review)
AIs ASKED: Gemini 3.8 Flash (1 call with search) and OpenRouter free models. particle-ai/particle-1 gave a careful answer; liquid/lfm-3-1.7b answered but contradicts itself (too small to use); Nemotron 404, Gemma and Intellect rate-limited, two Flint models timed out.
  All three: no published study on whether DraftKings' or FanDuel's first college total is closer to the close, and none on teams arriving on game day after cancelled flights. Gemini and Particle both name The Prediction Tracker (thepredictiontracker.com/basketball.php) as a public log of many models against the line -> still not opened here; a lead only.
FREE SOURCES: no new one. codefixsolution.com guide to college prediction sites: written by the owner of one of them, no closing-line results -> not evidence.
TONIGHT'S ANGLE (weather and travel): the Dec 28-29 nor'easter. No study found, a few games a year, and news of delays is public. What it is good for is protection: check that open bets' games are still on (Akron at UMass moved to Dec 30). Dropped as an edge.
WHAT FAILED: contest and GitHub sweep (private repo not attached); one travel article could not be opened.
7-RUN REVIEW: useful = Talisman Red (now collected), official NBA injury reports (now archived), honest public models that all fail to beat the close (saves us building the same). Not useful = asking AIs for studies (no usable source in 5 of 6 tries), leads that need a direct link, anything on GitHub outside this run's access.
  From now on: one AI question a run at most, aimed at breaking our own findings; prefer sources we can record ourselves with a timestamp; no more 'find a tracked model' searches outside the Sunday sweep.
NEXT ANGLES: MLB move reversals (February), first-total lead (parked), women's college availability by hand on busy days.

## 2026-12-30 (run 8)
AIs ASKED: Gemini 3.8 Flash, 1 call with search, asked to break the J8 re-test. Useful: projections are averages and lines are middles, so split Overs and Unders. That split led to UB1 (Unders ~1 point better than priced, not enough). It found no published test of public NBA projections against closing prop prices, and none on early-tip college totals.
AIs/MODELS: no new one (GitHub sweep still blocked).
FREE SOURCES: no new one. MacFax changed its ratings page; our reader is fixed.
TONIGHT'S ANGLE (schedule quirk): college games before 1 PM local (New Year's Eve and Day). No study found by search or Gemini; the one paper that came up (UNC Charlotte 2016-012) is about point shaving. Dropped, not tested by us.
WHAT FAILED: contest and GitHub sweep (private repo not attached); searches for same-day women's injury news returned old seasons.
NEXT ANGLES: MLB move reversals (February), first-total lead (parked), women's availability by hand on busy days.

## 2026-12-31 (run 9)
AIs ASKED: Gemini 3.8 Flash, 1 call with search, asked to break the latency finding. Useful: 'Pinnacle overshoots and comes back' -> tested the same day (PR1), not true on average. It knows no published 2023-26 study of US retail prices against Pinnacle's close for college totals. Its claim that another vig method is worth +1.2 to +2.5% on totals is not backed by any source; not used.
AIs/MODELS: no new one (GitHub sweep still blocked).
FREE SOURCES: teamrankings.com/ncb/odds-movement/over-under/results | men's college totals since 2008, results by size of the open-to-close move | 83,630 games, overs 50.0% | read by hand through the page reader; no book named, no prices, terms for automated use not checked -> background only: after a move the close is fair.
TONIGHT'S ANGLE (New Year's Eve games): school previews (Southern Indiana, Xavier, Syracuse) as a source of absences. Three pages read, none named a missing player -> previews are not an injury source.
WHAT FAILED: contest and GitHub sweep (private repo not attached).
NEXT ANGLES: MLB move reversals (February), college totals that keep moving (needs a fresh month of ticks), women's availability by hand on busy days.

## 2027-01-01 (run 10)
AIs ASKED: one question to the panel (2 Gemini and 8 free OpenRouter models answered in about 5 minutes), asked to break the hockey shots finding. Useful: judge by another book and group by day -> done the same day, the finding held. Warning worth keeping: limits on overnight props may be $10 to $50 (their claim, not checked).
FREE SOURCES: OddsPapi history also covers NHL player props with times at DraftKings and Fanatics (real sample pulled, 303 games). ESPN's prop feed covers NHL and NBA with prices, NFL with lines only, colleges nothing. NHL's api-web.nhle.com and Natural Stat Trick were named by the AIs: terms not checked, not used.
TONIGHT'S ANGLE (arena conditions): official scorers count shots differently by arena (arXiv 1412.1035). Tested on this season: no gain (RINK1).
WHAT FAILED: contest and GitHub sweep (private repo not attached); a web search for when books post shots props returned only pick articles.
NEXT ANGLES: how early Fanatics and FanDuel post other NHL props, MLB move reversals (February), first-total lead (parked).

## 2027-01-01 (run 11, 9 AM ET, first run with the private repo)
GITHUB SWEEP (makes up for Dec 27): 6,627 repos, 199 new, 15 looked up, 14 read.
FREE SOURCES: jaredpatchett/WCBB-Model data/hist_odds | women's college spreads and totals, DraftKings, FanDuel, Fanatics and others | 298 days Nov 2024 - Dec 13 2026, 3-5 looks a day, then 2 a day in logs/odds_log.jsonl | no license, copied from The Odds API -> read only, never republish | sample: 152 game rows over 5 days, median look 139 min before tip | good for tests, too slow for alerts.
  willyjo423/sportslines | every change of the 7-9 book middle since Nov 1 2026, several sports | no license shown | our own logs are finer. minmaxxxer/pinnacle-historical-odds | MIT | Pinnacle open and close winner prices 2024-25, 20,401 games, no college.
AIs/MODELS: jaredpatchett women's model, graded against near-tip lines at 3+ points: spreads 86-66 and totals 76-79 in 2026-27 (the season it was not tuned on). hburgoyne/nocap-sports: predictions saved since Dec 27; says closing odds beat all its models. gwjp19/LeAI-NCAAB-Predictor: log loss 0.558 vs 0.552 for Polymarket an hour before tip. None sharper than the market. The-Mech-Model is gone.
AIs ASKED: Gemini, in the private contest only.
PAID: minmaxxxer full Pinnacle history, 340,421 games with spreads and totals; price not checked. Closest free: our archive since Dec 14 and ESPN open/close.
TONIGHT'S ANGLE (arena conditions): empty student sections over winter break. samford.edu study, 19,285 games 2017-21: home win rate fell almost 5 points without crowds in 2020-21, nothing on the spread. Not tested by us; may enter the contest.
WHAT FAILED: one Gemini answer cut off by our length limit (fixed in the private helper).
NEXT ANGLES: winter-break crowds, MLB move reversals (February), women's prices later in the morning with the new history.

## 2027-01-01 (chat, his question: bonuses, maximums, limits at BetMGM and BetRivers)
- BetMGM MD first bet offer, official page: md.betmgm.com/en/engage/lan/sports/first-bet-offer. Up to $1,500 back in bonus bets, 7 days.
- BetRivers MD: sportsbookreview.com/bonuses/betrivers-promo-code (up to $500, 30 days) and bettingusa.com/sports/reviews/betrivers-sportsbook (14 days; boosts 20 to 50%, max bet $25, max extra $250). playnj.com/reviews/betrivers-sportsbook: 20% boost by weekday (New Jersey page).
- Limits: oddsassist.com reviews of both books; betsuite.ai/blog/how-to-avoid-getting-limited gives BetMGM days to 5 weeks and BetRivers 24 hours to 2 months, calls it 'rough folklore, not data'. Massachusetts review: about 0.64% of accounts limited (ibebet.com, secondary source). No hard data on speed by book found.

## 2027-01-02 (run 12)
AIs ASKED: Gemini 3.8 Flash, 1 call with search, asked to break tonight's angle. Its answer: no published test against the closing spread. Its source terms were not checked by us.
AIs/MODELS: no new one. GitHub sweep is due Sunday Jan 3.
FREE SOURCES: thesportstack.io/cbb/studies/home-court-advantage-college-basketball | own rating model, 5,736 games in 2025-26 with a market close | home teams underrated 1.57 points Nov-Dec, overrated 1.33 from Jan 1, by ITS model, not by the spread; adding crowd size did not help its spread error (9.362 against 9.322) | data source not named -> background only. Women's open and close spreads 2024 to 2027 pulled free from ESPN (kept privately): about 800 DraftKings games a season.
TONIGHT'S ANGLE (arena conditions): students away over winter break. Why the market might miss it: the home edge is set for a season, not by week. Against it: no study versus the spread, no usable free attendance or term-date source found, and the one public model that added crowd size got slightly worse. Dropped as an edge, not tested by us.
WHAT FAILED: women's injury news search found one season-ending case (Indiana, hurt Nov 9), too old to help.
PAID: none.
NEXT ANGLES: women's prices later in the morning with the public archive, MLB move reversals (February), how early Fanatics and FanDuel post other NHL props.
