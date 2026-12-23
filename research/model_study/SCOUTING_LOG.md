# Scouting log (new sources, AIs/agents, angles). One dated entry per run. Every 7th run: review, drop search methods that find nothing.
Format per source: link | covers | history | update speed | terms for automated use | before the line moves? | sample pulled? | verdict.
Search-method tally (method: runs tried / useful finds): web search 'open-source model + tracked record': 1/1 | ask Gemini for sources: 1/0 (leads only) | OpenRouter free models: 1/0 (Dec 23 all failed)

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
