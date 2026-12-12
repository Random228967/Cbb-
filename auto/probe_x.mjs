const k = process.env.ODDS_API_KEY;
const r = await fetch(`https://api.the-odds-api.com/v4/sports/americanfootball_ncaaf/odds/?apiKey=${k}&regions=us,eu&markets=h2h,spreads,totals&bookmakers=draftkings,fanduel,betmgm,pinnacle,betonlineag,lowvig,betrivers&oddsFormat=american`);
console.log('PG credits', r.headers.get('x-requests-remaining'));
for (const g of await r.json()) if (/Army/.test(g.home_team + g.away_team) && /Navy/.test(g.home_team + g.away_team)) {
  console.log('PG GAME', g.away_team, '@', g.home_team, g.commence_time);
  for (const b of g.bookmakers) for (const m of b.markets) console.log('PG ', b.key.padEnd(12), m.key.padEnd(7), JSON.stringify(m.outcomes.map((o) => [o.name, o.point, o.price])));
}
