// One-off (Dec 24, user request): fresh Texans-Eagles prices for the Fanatics same-game boosts. Never bets.
const O = process.env.ODDS_API_KEY, BK = 'draftkings,fanduel,pinnacle,betmgm,williamhill_us,betrivers,fanatics,hardrockbet,espnbet', H = 'https://api.the-odds-api.com/v4/sports/americanfootball_nfl';
const J = async (u) => { const r = await fetch(u); return [await r.json(), r.headers.get('x-requests-remaining')]; };
const [ev, l0] = await J(`${H}/events?apiKey=${O}&commenceTimeTo=2026-12-25T08:00:00Z`); console.log('LEFT', l0);
for (const e of ev) { console.log('EV', e.away_team, '@', e.home_team, e.commence_time); if (!/Eagles/.test(e.home_team)) continue;
  const [g, l] = await J(`${H}/events/${e.id}/odds?apiKey=${O}&bookmakers=${BK}&oddsFormat=american&includeLinks=true&markets=h2h,spreads,totals,alternate_spreads,alternate_totals,team_totals,spreads_h1,totals_h1,h2h_h1`); console.log('LEFT', l, g.message || '');
  for (const b of g.bookmakers || []) { console.log('BK', b.key, b.last_update || '', b.markets.map((m) => m.key + ':' + m.outcomes.length).join(' ')); }
  console.log('AX ' + JSON.stringify({ s: 'americanfootball_nfl', t: g.commence_time, h: g.home_team, a: g.away_team, b: Object.fromEntries((g.bookmakers || []).map((b) => [b.key, Object.fromEntries(b.markets.map((m) => [m.key, m.outcomes.map((o) => [m.key === 'team_totals' ? o.description + ' ' + o.name : o.name, o.point ?? null, o.price, /fanatics/.test(b.key) ? o.link : undefined])]))])) })); }
