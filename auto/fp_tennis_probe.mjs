// One-off probe (delete after use): does the FantasyPros public API serve tennis? Prints HTTP status + a snippet per candidate path.
const K = process.env.FANTASYPROS_API_KEY, B = 'https://api.fantasypros.com/public/v2/json';
const paths = ['/', '/tennis', '/tennis/2026/players', '/tennis/2026/projections?type=daily', '/atp', '/wta', '/sports', '/nba/2026/players', '/wnba/2026/players'];
for (const p of paths) {
  try {
    const r = await fetch(B + p, { headers: { 'x-api-key': K, accept: 'application/json' } });
    const t = await r.text();
    console.log(`${r.status} ${p} :: ${t.slice(0, 220).replace(/\s+/g, ' ')}`);
  } catch (e) { console.log(`ERR ${p} ${e.message}`); }
  await new Promise((s) => setTimeout(s, 2000));
}
