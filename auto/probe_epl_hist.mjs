// One-off research probe (Dec 14 2026): 3 historical EPL h2h snapshots (Pinnacle + 9 books, 10 credits each = 30, today's research budget).
// Tests whether FanDuel/Fanatics beat Pinnacle at the SAME moment (the SBR-opener finding could be a timing artifact). Delete after use.
const K = process.env.ODDS_API_KEY, BOOKS = 'pinnacle,draftkings,fanduel,fanatics,betmgm,williamhill_us,betrivers,espnbet,betonlineag,lowvig';
for (const at of ['2026-10-27T17:00:00Z', '2026-11-03T17:00:00Z', '2026-11-24T17:00:00Z']) {
  const r = await fetch(`https://api.the-odds-api.com/v4/historical/sports/soccer_epl/odds?apiKey=${K}&bookmakers=${BOOKS}&markets=h2h&oddsFormat=american&date=${at}`);
  console.log('SNAP', at, 'HTTP', r.status, 'cost', r.headers.get('x-requests-last'), 'left', r.headers.get('x-requests-remaining'));
  if (!r.ok) { console.log((await r.text()).slice(0, 200)); continue; }
  const j = await r.json();
  for (const ev of j.data || []) {
    const P = {};
    for (const b of ev.bookmakers || []) { const m = (b.markets || []).find((x) => x.key === 'h2h'); if (!m) continue; const g = (n) => m.outcomes.find((o) => o.name === n)?.price; P[b.key] = [g(ev.home_team), g('Draw'), g(ev.away_team), b.last_update]; }
    console.log('EV|' + JSON.stringify({ snap: j.timestamp, t: ev.commence_time, h: ev.home_team, a: ev.away_team, P }));
  }
}
