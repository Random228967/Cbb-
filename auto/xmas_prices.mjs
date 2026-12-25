// One-off (Dec 25, user request): Christmas NBA and NFL prices for FanDuel and DraftKings boosts. Never bets. About 22 credits.
const K = process.env.ODDS_API_KEY, H = 'https://api.the-odds-api.com/v4/sports', B = 'fanduel,draftkings,pinnacle,betmgm,williamhill_us,betrivers,espnbet,hardrockbet,fanatics,bovada';
const z = await fetch(`${H}?apiKey=${K}`); await z.text(); const left0 = Number(z.headers.get('x-requests-remaining')); console.log('LEFT0', left0);
if (left0 < 3060) { console.log('STOP: too close to the 3,000 floor'); process.exit(0); }
const end = new Date('2026-12-26T06:00:00Z'); let left = left0;
const out = (tag, g, bs) => { for (const b of bs || []) for (const m of b.markets) for (const o of m.outcomes) console.log('AX ' + JSON.stringify([tag, `${g.away_team} @ ${g.home_team}`, g.commence_time, m.key, o.name, o.point ?? null, b.key, o.price, ['fanduel', 'draftkings'].includes(b.key) ? (o.link || m.link || null) : null])); };
for (const [s, tag] of [['basketball_nba', 'NBA'], ['americanfootball_nfl', 'NFL']]) {
  const r = await fetch(`${H}/${s}/odds?apiKey=${K}&bookmakers=${B}&markets=h2h,spreads,totals&oddsFormat=american&includeLinks=true&commenceTimeTo=2026-12-26T06:00:00Z`); const gs = await r.json(); left = Number(r.headers.get('x-requests-remaining'));
  if (!Array.isArray(gs)) { console.log('ERR', JSON.stringify(gs).slice(0, 200)); continue; }
  for (const g of gs) { if (new Date(g.commence_time) < Date.now() || new Date(g.commence_time) > end) continue; out(tag, g, g.bookmakers);
    if (process.env.ARGS === 'main') continue;
    const q = await fetch(`${H}/${s}/events/${g.id}/odds?apiKey=${K}&bookmakers=${B}&markets=alternate_spreads,alternate_totals&oddsFormat=american&includeLinks=true`); const j = await q.json(); left = Number(q.headers.get('x-requests-remaining')); out(tag, g, j.bookmakers); }
}
console.log('LEFT', left);
