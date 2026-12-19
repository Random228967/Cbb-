// Dec 19: NFL games today, FanDuel vs Pinnacle (main + alternate lines) for the 30% profit boost. ~12 credits.
const KEY = process.env.ODDS_API_KEY;
const get = async (u) => (await fetch(u)).json();
const ev = await get(`https://api.the-odds-api.com/v4/sports/americanfootball_nfl/events?apiKey=${KEY}`);
const now = Date.now();
const today = ev.filter((g) => { const t = new Date(g.commence_time).getTime(); return t > now && t < now + 12 * 3600e3; });
console.log('GAMES ' + JSON.stringify(today.map((g) => [g.id, g.away_team, g.home_team, g.commence_time])));
for (const g of today) {
  const j = await get(`https://api.the-odds-api.com/v4/sports/americanfootball_nfl/events/${g.id}/odds?apiKey=${KEY}&bookmakers=fanduel,pinnacle,draftkings&markets=h2h,spreads,totals,alternate_spreads,alternate_totals&oddsFormat=american&includeLinks=true`);
  for (const B of j.bookmakers || []) for (const m of B.markets || []) for (const o of m.outcomes || []) console.log('ROW ' + JSON.stringify([g.away_team + ' @ ' + g.home_team, B.key, m.key, o.name, o.point ?? null, o.price, B.key === 'fanduel' ? (o.link || m.link || null) : null]));
}
