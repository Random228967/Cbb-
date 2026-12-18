// One-off (Dec 18, user-requested): legs for today's 3 DraftKings boosts (NHL CHI@OTT 30% SGP, NBA 30% parlay, CBB 50% SGPx).
// Prints LEG lines (DraftKings + other books incl. Pinnacle). ~80 credits. Never bets.
const KEY = process.env.ODDS_API_KEY;
const BOOKS = 'draftkings,fanduel,fanatics,betmgm,williamhill_us,betrivers,espnbet,hardrockbet,pinnacle,bovada';
let left = '';
const tag = { basketball_nba: 'NBA', icehockey_nhl: 'NHL', basketball_ncaab: 'CBB' };
const out = (sk, g, B, m, o) => console.log('LEG ' + JSON.stringify([tag[sk], `${g.away_team}@${g.home_team}`, g.commence_time, m.key, o.description || '', o.name, o.point ?? null, B.key, o.price, B.key === 'draftkings' ? (o.link || m.link || B.link || null) : null]));
const now = Date.now();
// bulk game lines: NBA + CBB (cheap), all of today
for (const sk of ['basketball_ncaab', 'basketball_nba']) {
  const r = await fetch(`https://api.the-odds-api.com/v4/sports/${sk}/odds?apiKey=${KEY}&bookmakers=${BOOKS}&markets=h2h,spreads,totals&oddsFormat=american&includeLinks=true`); left = r.headers.get('x-requests-remaining');
  const j = await r.json(); console.log('BULK', sk, Array.isArray(j) ? j.length : JSON.stringify(j).slice(0, 200), 'cost', r.headers.get('x-requests-last'));
  for (const g of Array.isArray(j) ? j : []) { const t = new Date(g.commence_time).getTime(); if (t < now + 20 * 60e3 || t > now + 14 * 3600e3) continue; console.log(`GAME ${tag[sk]} | ${g.away_team} @ ${g.home_team} | ${g.commence_time}`); for (const B of g.bookmakers || []) for (const m of B.markets || []) for (const o of m.outcomes || []) out(sk, g, B, m, o); }
}
// per-event props: NBA player props + NHL game (CHI@OTT) props
for (const [sk, pick, mk] of [
  ['basketball_nba', () => true, 'player_points,player_rebounds,player_assists,player_threes'],
  ['icehockey_nhl', (g) => /Chicago/.test(g.home_team + g.away_team) && /Ottawa/.test(g.home_team + g.away_team), 'h2h,spreads,totals,player_points,player_shots_on_goal,player_goals,player_assists,team_totals'],
]) {
  const ev = await (await fetch(`https://api.the-odds-api.com/v4/sports/${sk}/events?apiKey=${KEY}`)).json();
  for (const g of ev.filter((g) => pick(g) && new Date(g.commence_time).getTime() > now + 15 * 60e3 && new Date(g.commence_time).getTime() < now + 14 * 3600e3)) {
    const r = await fetch(`https://api.the-odds-api.com/v4/sports/${sk}/events/${g.id}/odds?apiKey=${KEY}&bookmakers=${BOOKS}&markets=${mk}&oddsFormat=american&includeLinks=true`); left = r.headers.get('x-requests-remaining');
    const j = await r.json(); console.log(`EVGAME ${tag[sk]} | ${g.away_team} @ ${g.home_team} | ${g.commence_time} | cost ${r.headers.get('x-requests-last')}`);
    for (const B of j.bookmakers || []) for (const m of B.markets || []) for (const o of m.outcomes || []) out(sk, g, B, m, o);
  }
}
console.log('END credits left', left);
