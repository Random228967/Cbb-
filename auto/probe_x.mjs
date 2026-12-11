const k = process.env.ODDS_API_KEY;
const r = await fetch(`https://api.the-odds-api.com/v4/sports/basketball_nba/odds/?apiKey=${k}&regions=us,eu&markets=h2h,spreads,totals&bookmakers=draftkings,fanduel,pinnacle,betmgm,betonlineag,lowvig,betrivers&oddsFormat=american`);
console.log('PG credits left', r.headers.get('x-requests-remaining'));
const games = await r.json();
for (const g of games) {
  const t = new Date(g.commence_time); if (t - Date.now() > 20 * 3600e3) continue;
  console.log('PG GAME', g.away_team, '@', g.home_team, g.commence_time);
  for (const b of g.bookmakers) for (const m of b.markets) console.log('PG ', b.key.padEnd(12), m.key.padEnd(7), JSON.stringify(m.outcomes.map((o) => [o.name, o.point, o.price])));
}
