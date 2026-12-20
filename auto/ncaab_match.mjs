// Dec 20: are the Pinnacle college basketball games the scanner missed (Army/Rutgers, New Haven/BC, Siena/Colgate, Central Penn/Mount St. Mary's) in The Odds API feed?
const KEY = process.env.ODDS_API_KEY;
const r = await fetch(`https://api.the-odds-api.com/v4/sports/basketball_ncaab/odds/?apiKey=${KEY}&regions=us&markets=h2h&oddsFormat=american`);
console.log('left', r.headers.get('x-requests-remaining'), 'status', r.status);
const j = await r.json();
console.log('ODDS_API_GAMES', j.length);
for (const g of j) console.log('OA', g.commence_time, g.away_team, '@', g.home_team, 'books:', g.bookmakers.length);
