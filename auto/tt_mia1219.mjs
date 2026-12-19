// Dec 19: Texas Tech @ Miami CFP prices, DK/Fanatics/FanDuel vs Pinnacle. ~3 credits.
const KEY = process.env.ODDS_API_KEY;
const get = async (u) => (await fetch(u)).json();
const ev = await get(`https://api.the-odds-api.com/v4/sports/americanfootball_ncaaf/events?apiKey=${KEY}`);
const g = ev.find((x) => /Miami/.test(x.home_team) && /Texas Tech/.test(x.away_team));
if (!g) { console.log('NOGAME'); process.exit(0); }
const j = await get(`https://api.the-odds-api.com/v4/sports/americanfootball_ncaaf/events/${g.id}/odds?apiKey=${KEY}&bookmakers=draftkings,fanduel,fanatics,pinnacle&markets=h2h,spreads,totals&oddsFormat=american&includeLinks=true&includeSids=true`);
for (const B of j.bookmakers || []) for (const m of B.markets || []) for (const o of m.outcomes || []) console.log('ROW ' + JSON.stringify([B.key, m.key, o.name, o.point ?? null, o.price, o.link || null]));
