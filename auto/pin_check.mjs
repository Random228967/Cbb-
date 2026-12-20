// Quick check: which Pinnacle lines are live right now (NBA + NFL), main markets, with the game start time.
const KEY = process.env.ODDS_API_KEY;
for (const sp of ['basketball_nba', 'americanfootball_nfl']) {
  const r = await fetch(`https://api.the-odds-api.com/v4/sports/${sp}/odds/?apiKey=${KEY}&bookmakers=pinnacle&markets=h2h,spreads,totals&oddsFormat=american`);
  if (!r.ok) { console.log('ERR', sp, r.status); continue; }
  const j = await r.json(); console.log('left', r.headers.get('x-requests-remaining'), sp, 'games with pinnacle:', j.filter((g) => g.bookmakers?.length).length, 'of', j.length);
  for (const g of j) { const pn = g.bookmakers?.[0]; console.log('PIN', g.commence_time, g.away_team, '@', g.home_team, pn ? pn.markets.map((m) => m.key + ':' + m.outcomes.length).join(',') : 'NO PINNACLE'); }
}
console.log('NOW', new Date().toISOString());
