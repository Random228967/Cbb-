const u = `https://api.the-odds-api.com/v4/sports/basketball_ncaab/odds/?apiKey=${process.env.ODDS_API_KEY}&markets=totals&bookmakers=draftkings,fanduel&oddsFormat=american`;
const r = await fetch(u); console.log('credits left', r.headers.get('x-requests-remaining'));
const games = await r.json();
console.log('games', games.length);
for (const g of games) if (/thomas|arkansas st/i.test(g.home_team + g.away_team)) console.log(JSON.stringify({ h: g.home_team, a: g.away_team, t: g.commence_time, b: g.bookmakers.map((b) => [b.key, b.markets[0]?.outcomes.map((o) => `${o.name} ${o.point} ${o.price}`)]) }));
