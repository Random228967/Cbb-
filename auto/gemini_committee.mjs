// One-off (Dec 24, user request): Christmas NBA prices, alternates and injuries for the DraftKings 3-leg boost. Never bets.
const O = process.env.ODDS_API_KEY, BK = 'draftkings,fanduel,pinnacle,betmgm,williamhill_us,betrivers,fanatics,hardrockbet,espnbet', H = 'https://api.the-odds-api.com/v4/sports/basketball_nba';
const J = async (u) => { const r = await fetch(u); return [await r.json(), r.headers.get('x-requests-remaining')]; };
const [ev, l0] = await J(`${H}/events?apiKey=${O}&commenceTimeFrom=2026-12-25T21:30:00Z&commenceTimeTo=2026-12-26T09:00:00Z`); console.log('LEFT', l0);
for (const e of ev) { console.log('EV', e.away_team, '@', e.home_team, e.commence_time);
  const [g, l] = await J(`${H}/events/${e.id}/odds?apiKey=${O}&bookmakers=${BK}&oddsFormat=american&includeLinks=true&markets=h2h,spreads,totals,alternate_spreads,alternate_totals`); console.log('LEFT', l, g.message || '');
  console.log('AX ' + JSON.stringify({ s: 'basketball_nba', t: g.commence_time, h: g.home_team, a: g.away_team, b: Object.fromEntries((g.bookmakers || []).map((b) => [b.key, Object.fromEntries(b.markets.map((m) => [m.key, m.outcomes.map((o) => b.key === 'draftkings' ? [o.name, o.point ?? null, o.price, o.link] : [o.name, o.point ?? null, o.price])]))])) })); }
const T = new Set(ev.flatMap((e) => [e.away_team, e.home_team])); const [i] = await J('https://site.api.espn.com/apis/site/v2/sports/basketball/nba/injuries');
for (const t of i?.injuries || []) if ([...T].some((n) => n.split(' ').pop() === t.displayName.split(' ').pop())) for (const p of t.injuries || []) console.log('II', t.displayName, '|', p.athlete?.displayName, '|', p.status, '|', (p.date || '').slice(0, 16), '|', (p.shortComment || '').slice(0, 220));
