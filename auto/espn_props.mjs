// Dec 18 one-off: Indiana @ BYU player props (ESPN Bet and others). ~5 credits.
const KEY = process.env.ODDS_API_KEY;
const ev = await (await fetch(`https://api.the-odds-api.com/v4/sports/americanfootball_ncaaf/events?apiKey=${KEY}`)).json();
const g = ev.find((x) => /Indiana/.test(x.home_team + x.away_team) && /BYU/.test(x.home_team + x.away_team));
const r = await fetch(`https://api.the-odds-api.com/v4/sports/americanfootball_ncaaf/events/${g.id}/odds?apiKey=${KEY}&bookmakers=espnbet,draftkings,fanduel,betmgm,williamhill_us,betrivers,hardrockbet,pinnacle,bovada&markets=player_pass_yds,player_rush_yds,player_reception_yds,player_anytime_td,player_pass_tds&oddsFormat=american`);
const j = await r.json();
for (const B of j.bookmakers || []) for (const m of B.markets || []) for (const o of m.outcomes || [])
  console.log('LEG ' + JSON.stringify(['CFB', `${g.away_team}@${g.home_team}`, m.key, o.description || '', o.name, o.point ?? null, B.key, o.price, null]));
console.log('END credits left', r.headers.get('x-requests-remaining'));
