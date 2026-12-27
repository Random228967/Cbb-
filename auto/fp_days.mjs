// One-off (Dec 26): the same FantasyPros daily NBA projections season_props.mjs saves, for days after its last run. ARGS = dates. Prints one compressed line per day.
import zlib from 'zlib';
const K = process.env.FANTASYPROS_API_KEY;
for (const d of (process.env.ARGS || '').trim().split(/\s+/)) {
  const r = await fetch(`https://api.fantasypros.com/public/v2/json/nba/2026/projections?type=daily&date=${d}`, { headers: { 'x-api-key': K, accept: 'application/json' } }); const j = r.ok ? await r.json() : null;
  const p = (j?.player || j?.players || []).map((x) => [x.name, x.team_id, x.points, x.rebounds, x.assists, x.three_points_made, x.minutes]);
  console.log(`FPDAY ${d} ${r.status} date=${j?.date} n=${p.length} ${zlib.gzipSync(Buffer.from(JSON.stringify(p))).toString('base64')}`); await new Promise((s) => setTimeout(s, 2200));
}
