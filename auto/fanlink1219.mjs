// Dec 19: Fanatics slip link for Texas-Boise State Under 51.5. ~2 credits.
const KEY = process.env.ODDS_API_KEY;
const ev = await (await fetch(`https://api.the-odds-api.com/v4/sports/americanfootball_ncaaf/events?apiKey=${KEY}`)).json();
const g = ev.find((x) => /Texas Longhorns/.test(x.home_team) && /Boise/.test(x.away_team));
if (!g) { console.log('NOGAME'); process.exit(0); }
const j = await (await fetch(`https://api.the-odds-api.com/v4/sports/americanfootball_ncaaf/events/${g.id}/odds?apiKey=${KEY}&bookmakers=fanatics&markets=totals&oddsFormat=american&includeLinks=true&includeSids=true`)).json();
for (const B of j.bookmakers || []) for (const m of B.markets || []) for (const o of m.outcomes || []) console.log('LINK', JSON.stringify([o.name, o.point, o.price, o.link || m.link || B.link || null]));
