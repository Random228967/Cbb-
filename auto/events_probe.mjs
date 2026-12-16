const r = await fetch(`https://api.the-odds-api.com/v4/sports/basketball_nba/events?apiKey=${process.env.ODDS_API_KEY}`); const j = await r.json();
for (const g of j) console.log('EVT', g.commence_time, g.away_team, '@', g.home_team, g.id.slice(0, 6));
