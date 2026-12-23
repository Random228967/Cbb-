// One-off (Dec 23): main lines for the FanDuel boost, ~12 Odds API credits. Never bets.
const O = process.env.ODDS_API_KEY, BK = 'draftkings,fanduel,pinnacle,betmgm,williamhill_us,betrivers,fanatics,hardrockbet,espnbet';
for (const s of ['basketball_ncaab', 'basketball_nba', 'americanfootball_nfl', 'americanfootball_ncaaf']) {
  const r = await fetch(`https://api.the-odds-api.com/v4/sports/${s}/odds?apiKey=${O}&markets=h2h,spreads,totals&bookmakers=${BK}&oddsFormat=american&commenceTimeTo=2026-12-26T05:00:00Z`), j = await r.json();
  console.log('LEFT', s, r.headers.get('x-requests-remaining')); for (const g of Array.isArray(j) ? j : []) console.log('GX ' + JSON.stringify({ s, t: g.commence_time, h: g.home_team, a: g.away_team, b: Object.fromEntries(g.bookmakers.map((b) => [b.key, Object.fromEntries(b.markets.map((m) => [m.key, m.outcomes.map((o) => [o.name, o.point ?? null, o.price])]))])) }));
}
