// One-off probe (delete after use): does the FantasyPros public API serve tennis? Calibrate with a known-good NBA path first.
const K = process.env.FANTASYPROS_API_KEY, B = 'https://api.fantasypros.com/public/v2/json';
const paths = ['/nba/2026/projections?type=daily', '/tennis/2026/projections?type=daily', '/tennis/2026/projections', '/tennis/2026/players',
  '/atp/2026/projections?type=daily', '/wta/2026/projections?type=daily', '/tennis/2026/schedule', '/nhl/2026/projections?type=daily', '/mlb/2026/projections?type=daily', '/ufc/2026/projections?type=daily'];
for (const p of paths) {
  try {
    const r = await fetch(B + p, { headers: { 'x-api-key': K, accept: 'application/json' } });
    const t = await r.text();
    console.log(`RESULT ${r.status} ${p} :: ${t.slice(0, 160).replace(/\s+/g, ' ')}`);
  } catch (e) { console.log(`RESULT ERR ${p} ${e.message}`); }
  await new Promise((s) => setTimeout(s, 2000));
}
