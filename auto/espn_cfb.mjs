// Dec 18 one-off: ESPN Bet college football parlay for the ESPN Bet & Get token (3+ legs, +300 or longer). ~5 credits per game, max 4 games.
const KEY = process.env.ODDS_API_KEY;
const ev = await (await fetch(`https://api.the-odds-api.com/v4/sports/americanfootball_ncaaf/events?apiKey=${KEY}`)).json();
const gs = ev.filter((g) => new Date(g.commence_time) > Date.now() + 10 * 60000 && new Date(g.commence_time) < new Date('2026-12-19T05:00:00Z'));
console.log('EVENTS', gs.length, gs.map((g) => `${g.away_team}@${g.home_team} ${g.commence_time}`).join(' | '));
let left = '';
for (const g of gs.slice(0, 4)) {
  const r = await fetch(`https://api.the-odds-api.com/v4/sports/americanfootball_ncaaf/events/${g.id}/odds?apiKey=${KEY}&bookmakers=espnbet,draftkings,fanduel,betmgm,williamhill_us,betrivers,hardrockbet,pinnacle,bovada&markets=h2h,spreads,totals,alternate_spreads,alternate_totals&oddsFormat=american`);
  left = r.headers.get('x-requests-remaining'); const j = await r.json();
  console.log(`GAME CFB | ${g.away_team} @ ${g.home_team} | ${g.commence_time}`);
  for (const B of j.bookmakers || []) for (const m of B.markets || []) for (const o of m.outcomes || [])
    console.log('LEG ' + JSON.stringify(['CFB', `${g.away_team}@${g.home_team}`, m.key, o.description || '', o.name, o.point ?? null, B.key, o.price, null]));
}
console.log('END credits left', left);
