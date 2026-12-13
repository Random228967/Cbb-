const K = process.env.ODDS_API_KEY;
const ev = await (await fetch(`https://api.the-odds-api.com/v4/sports/basketball_nba/events?apiKey=${K}`)).json();
const g = ev.find((e) => new Date(e.commence_time) > Date.now() + 3600e3);
console.log('PROPS event', g.away_team, '@', g.home_team, g.commence_time);
const r = await fetch(`https://api.the-odds-api.com/v4/sports/basketball_nba/events/${g.id}/odds?apiKey=${K}&regions=us,us2,eu,us_ex&markets=player_points&oddsFormat=american`);
console.log('PROPS cost', r.headers.get('x-requests-last'), 'left', r.headers.get('x-requests-remaining'));
const j = await r.json();
for (const b of j.bookmakers || []) console.log('PROPS', b.key, (b.markets[0]?.outcomes || []).length, 'outcomes, e.g.', JSON.stringify((b.markets[0]?.outcomes || []).slice(0, 2)));
