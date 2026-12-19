// Dec 19: Bears-Bills receiving/rushing yard props across all books (Odunze, Kincaid, Cook). ~3 credits.
const KEY = process.env.ODDS_API_KEY;
const get = async (u) => (await fetch(u)).json();
const ev = await get(`https://api.the-odds-api.com/v4/sports/americanfootball_nfl/events?apiKey=${KEY}`);
const g = ev.find((x) => /Chicago/.test(x.away_team) && /Buffalo/.test(x.home_team));
if (!g) { console.log('NOGAME'); process.exit(0); }
const j = await get(`https://api.the-odds-api.com/v4/sports/americanfootball_nfl/events/${g.id}/odds?apiKey=${KEY}&regions=us,us2&markets=player_reception_yds,player_rush_yds&oddsFormat=american&includeLinks=true`);
for (const B of j.bookmakers || []) for (const m of B.markets || []) for (const o of m.outcomes || []) if (/Odunze|Kincaid|Cook/.test(o.description || '')) console.log('ROW ' + JSON.stringify([B.key, m.key, o.description, o.name, o.point, o.price, B.key === 'fanduel' ? (o.link || m.link || null) : null]));
