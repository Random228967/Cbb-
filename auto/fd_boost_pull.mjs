// Dec 17 one-off: FanDuel boost tokens (NHL 30% 3+ leg, SF@LAC 30% SGP, Indiana@BYU 50%). Prints LEG lines with FanDuel links. ~55 Odds API credits.
const KEY = process.env.ODDS_API_KEY;
const BOOKS = 'fanduel,draftkings,betmgm,williamhill_us,betrivers,espnbet,hardrockbet,pinnacle,bovada,fanatics';
let left = '';
const SP = [
  ['icehockey_nhl', 'NHL', (g) => new Date(g.commence_time) > Date.now() + 10 * 60000 && new Date(g.commence_time) < new Date('2026-12-18T06:45:00Z'), 'h2h,spreads,totals,player_points,player_assists,player_shots_on_goal,player_goals,player_total_saves'],
  ['americanfootball_nfl', 'NFL', (g) => /Chargers/.test(g.home_team + g.away_team) && /San Francisco/.test(g.home_team + g.away_team) && new Date(g.commence_time) > Date.now(), 'h2h,spreads,totals,alternate_spreads,alternate_totals,player_pass_yds,player_pass_tds,player_pass_completions,player_rush_yds,player_reception_yds,player_receptions,player_anytime_td,player_rush_attempts,player_pass_yds_alternate,player_rush_yds_alternate,player_reception_yds_alternate,player_receptions_alternate'],
  ['americanfootball_ncaaf', 'CFB', (g) => /Indiana/.test(g.home_team + g.away_team) && /BYU/.test(g.home_team + g.away_team), 'h2h,spreads,totals,alternate_spreads,alternate_totals,player_pass_yds,player_rush_yds,player_reception_yds,player_anytime_td'],
];
for (const [sk, tag, pick, mk] of SP) {
  const r0 = await fetch(`https://api.the-odds-api.com/v4/sports/${sk}/events?apiKey=${KEY}`); const ev = await r0.json();
  for (const g of ev.filter(pick)) {
    const r = await fetch(`https://api.the-odds-api.com/v4/sports/${sk}/events/${g.id}/odds?apiKey=${KEY}&bookmakers=${BOOKS}&markets=${mk}&oddsFormat=american&includeLinks=true`); left = r.headers.get('x-requests-remaining'); const j = await r.json();
    console.log(`GAME ${tag} | ${g.away_team} @ ${g.home_team} | ${g.commence_time} | cost ${r.headers.get('x-requests-last')}`);
    for (const B of j.bookmakers || []) for (const m of B.markets || []) for (const o of m.outcomes || [])
      console.log('LEG ' + JSON.stringify([tag, `${g.away_team}@${g.home_team}`, m.key, o.description || '', o.name, o.point ?? null, B.key, o.price, B.key === 'fanduel' ? (o.link || m.link || B.link || null) : null]));
  }
}
console.log('END credits left', left);
