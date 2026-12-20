// Dec 20: anytime-TD prices at Fanatics vs every other book, all NFL games on Dec 20 (for the Fanatics Triple TD Jackpot). ~3 credits per game.
const KEY = process.env.ODDS_API_KEY;
const get = async (u) => { const r = await fetch(u); return r.json(); };
const ev = await get(`https://api.the-odds-api.com/v4/sports/americanfootball_nfl/events?apiKey=${KEY}&commenceTimeFrom=2026-12-20T12:00:00Z&commenceTimeTo=2026-12-21T09:00:00Z`);
console.log('EVENTS', ev.length);
for (const g of ev) {
  const j = await get(`https://api.the-odds-api.com/v4/sports/americanfootball_nfl/events/${g.id}/odds?apiKey=${KEY}&regions=us,us2,eu&markets=player_anytime_td&oddsFormat=american&includeLinks=true`);
  console.log('GAME ' + JSON.stringify([g.id, g.commence_time, g.away_team, g.home_team]));
  for (const B of j.bookmakers || []) for (const m of B.markets || []) for (const o of m.outcomes || []) console.log('ROW ' + JSON.stringify([g.id, B.key, o.description, o.name, o.price, B.key === 'fanatics' ? (o.link || m.link || B.link || null) : null]));
}
