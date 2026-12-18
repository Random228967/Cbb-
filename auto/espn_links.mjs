// Dec 18 one-off: ESPN Bet deep links for the Indiana @ BYU parlay legs. ~4 credits.
const KEY = process.env.ODDS_API_KEY;
const ev = await (await fetch(`https://api.the-odds-api.com/v4/sports/americanfootball_ncaaf/events?apiKey=${KEY}`)).json();
const g = ev.find((x) => /Indiana/.test(x.home_team + x.away_team) && /BYU/.test(x.home_team + x.away_team));
const r = await fetch(`https://api.the-odds-api.com/v4/sports/americanfootball_ncaaf/events/${g.id}/odds?apiKey=${KEY}&bookmakers=espnbet&markets=totals,alternate_totals&oddsFormat=american&includeLinks=true&includeSids=true`);
const j = await r.json();
console.log('EVLINK ' + JSON.stringify(j.bookmakers?.[0]?.link || null));
for (const B of j.bookmakers || []) for (const m of B.markets || []) { console.log('MKLINK ' + JSON.stringify([m.key, m.link || null])); for (const o of m.outcomes || []) {
  if ((m.key === 'h2h' && o.name === 'Indiana Hoosiers') || ((m.key === "alternate_totals" || m.key === "totals") && o.name === "Over" && (o.point === 43.5 || o.point === 44.5)) || (/Becker/.test(o.description || '') && o.name === 'Over') || (/Hoover/.test(o.description || '') && m.key === 'player_rush_yds' && o.name === 'Over'))
    console.log('OL ' + JSON.stringify([m.key, o.description || '', o.name, o.point ?? null, o.price, o.link || null, o.sid || null])); } }
console.log('END credits left', r.headers.get('x-requests-remaining'));
