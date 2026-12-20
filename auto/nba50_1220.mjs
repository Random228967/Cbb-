// Dec 20: DraftKings 50% NBA profit boost (3+ leg parlay, +300 min, $100 max, settles by 11:59 PM ET). DK + Pinnacle + FD NBA main lines for today.
const KEY = process.env.ODDS_API_KEY;
const r = await fetch(`https://api.the-odds-api.com/v4/sports/basketball_nba/odds/?apiKey=${KEY}&bookmakers=draftkings,pinnacle,fanduel&markets=h2h,spreads,totals&oddsFormat=american&commenceTimeFrom=2026-12-20T14:00:00Z&commenceTimeTo=2026-12-21T05:00:00Z`);
console.log('left', r.headers.get('x-requests-remaining'));
for (const g of await r.json()) for (const B of g.bookmakers) for (const m of B.markets) for (const o of m.outcomes)
  console.log('NBA ' + JSON.stringify([g.commence_time, `${g.away_team} @ ${g.home_team}`, B.key, m.key, o.name, o.point ?? null, o.price]));
