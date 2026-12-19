// Dec 19: FanDuel 30% NBA profit boost, 3+ leg parlays only, $10 max, +100 min, expires ~2 AM ET Dec 20. Prints all FanDuel + Pinnacle NBA main lines (both sides) for tonight's games.
const KEY = process.env.ODDS_API_KEY;
const r = await fetch(`https://api.the-odds-api.com/v4/sports/basketball_nba/odds/?apiKey=${KEY}&bookmakers=fanduel,pinnacle&markets=h2h,spreads,totals&oddsFormat=american&includeLinks=true&includeSids=true&commenceTimeTo=2026-12-20T07:00:00Z`);
console.log('left', r.headers.get('x-requests-remaining'));
for (const g of await r.json()) for (const B of g.bookmakers) for (const m of B.markets) for (const o of m.outcomes)
  console.log('NBA ' + JSON.stringify([g.commence_time, `${g.away_team} @ ${g.home_team}`, B.key, m.key, o.name, o.point ?? null, o.price, B.key === 'fanduel' ? (o.link || m.link || B.link || null) : null]));
