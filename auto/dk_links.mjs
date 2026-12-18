// Dec 18 one-off: DraftKings prices + links for the Indiana @ BYU parlay legs (ESPN Bet & Get token runs on DraftKings). ~5 credits.
const KEY = process.env.ODDS_API_KEY;
const ev = await (await fetch(`https://api.the-odds-api.com/v4/sports/americanfootball_ncaaf/events?apiKey=${KEY}`)).json();
const g = ev.find((x) => /Indiana/.test(x.home_team + x.away_team) && /BYU/.test(x.home_team + x.away_team));
const r = await fetch(`https://api.the-odds-api.com/v4/sports/americanfootball_ncaaf/events/${g.id}/odds?apiKey=${KEY}&bookmakers=draftkings&markets=player_anytime_td&oddsFormat=american&includeLinks=true`);
const j = await r.json();
for (const B of j.bookmakers || []) for (const m of B.markets || []) for (const o of m.outcomes || [])
  if (/Becker|Bachmeier/.test(o.description || "") && o.name === "Yes")
    console.log('OL ' + JSON.stringify([m.key, o.description || '', o.name, o.point ?? null, o.price, o.link || m.link || null]));
console.log('END credits left', r.headers.get('x-requests-remaining'));
