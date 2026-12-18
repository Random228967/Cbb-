// Dec 18 one-off: DK NBA 30% parlay boost + CBB 50% SGP(x) boost. Prints GAME/LEG lines (DraftKings links included). Capped ~150 Odds API credits.
const KEY = process.env.ODDS_API_KEY;
const BOOKS = 'draftkings,fanduel,betmgm,williamhill_us,betrivers,espnbet,hardrockbet,pinnacle,bovada';
const endET = new Date('2026-12-19T07:00:00Z'); let left = '', spent = 0;
const SP = [
  ['basketball_nba', 'NBA', 'h2h,spreads,totals,player_points,player_rebounds,player_assists,player_threes', 12],
  ['basketball_ncaab', 'CBB', 'h2h,spreads,totals,player_points,player_rebounds,player_assists', 9],
];
for (const [sk, tag, mk, maxG] of SP) {
  const ev = await (await fetch(`https://api.the-odds-api.com/v4/sports/${sk}/events?apiKey=${KEY}`)).json();
  const gs = ev.filter((g) => new Date(g.commence_time) > Date.now() + 25 * 60000 && new Date(g.commence_time) < endET).sort((a, b) => a.commence_time.localeCompare(b.commence_time));
  console.log(`EVENTS ${tag} ${gs.length}: ` + gs.map((g) => `${g.away_team}@${g.home_team} ${g.commence_time}`).join(' | '));
  for (const g of gs.slice(0, maxG)) {
    if (spent > 160) break;
    const r = await fetch(`https://api.the-odds-api.com/v4/sports/${sk}/events/${g.id}/odds?apiKey=${KEY}&bookmakers=${BOOKS}&markets=${mk}&oddsFormat=american&includeLinks=true`);
    left = r.headers.get('x-requests-remaining'); spent += +(r.headers.get('x-requests-last') || 0);
    if (!r.ok) { console.log('ERR', r.status); continue; }
    const j = await r.json();
    console.log(`GAME ${tag} | ${g.away_team} @ ${g.home_team} | ${g.commence_time}`);
    for (const B of j.bookmakers || []) for (const m of B.markets || []) for (const o of m.outcomes || [])
      console.log('LEG ' + JSON.stringify([tag, `${g.away_team}@${g.home_team}`, m.key, o.description || '', o.name, o.point ?? null, B.key, o.price, B.key === 'draftkings' ? (o.link || m.link || B.link || null) : null]));
  }
}
console.log('END spent', spent, 'credits left', left);
