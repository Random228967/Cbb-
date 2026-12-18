// Dec 18 one-off: Indiana @ BYU prices at DK / FanDuel / Fanatics for the three boost tokens. ~7 Odds API credits.
const KEY = process.env.ODDS_API_KEY;
const ev = await (await fetch(`https://api.the-odds-api.com/v4/sports/americanfootball_ncaaf/events?apiKey=${KEY}`)).json();
const g = ev.find((x) => /Indiana/.test(x.home_team + x.away_team) && /BYU/.test(x.home_team + x.away_team));
if (!g) { console.log('NO GAME'); process.exit(0); }
const r = await fetch(`https://api.the-odds-api.com/v4/sports/americanfootball_ncaaf/events/${g.id}/odds?apiKey=${KEY}&bookmakers=draftkings,fanduel,fanatics,betmgm,williamhill_us,betrivers,espnbet,hardrockbet,pinnacle,bovada&markets=h2h,spreads,totals,alternate_spreads,alternate_totals&oddsFormat=american&includeLinks=true`);
const j = await r.json();
console.log(`GAME CFB | ${g.away_team} @ ${g.home_team} | ${g.commence_time} | cost ${r.headers.get('x-requests-last')}`);
for (const B of j.bookmakers || []) for (const m of B.markets || []) for (const o of m.outcomes || [])
  console.log('LEG ' + JSON.stringify(['CFB', `${g.away_team}@${g.home_team}`, m.key, o.description || '', o.name, o.point ?? null, B.key, o.price, B.key === 'draftkings' ? (o.link || m.link || null) : null]));
console.log('END credits left', r.headers.get('x-requests-remaining'));
