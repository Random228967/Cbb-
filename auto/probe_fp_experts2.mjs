// Probe 2: does filtering to the most accurate NFL experts change rankings / projections? Is it available for past weeks?
const FP = 'https://api.fantasypros.com/public/v2/json', FH = { 'x-api-key': process.env.FANTASYPROS_API_KEY, accept: 'application/json' };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function get(path) {
  for (let a = 0; a < 3; a++) {
    const r = await fetch(FP + path, { headers: FH });
    if (r.status === 429) { await sleep(5000); continue; }
    await sleep(2200);
    if (!r.ok) { console.log('HTTP', r.status, path); return null; }
    return r.json();
  }
}
const ex = await get('/nfl/2026/rankings/experts?type=weekly');
const rows = (ex.experts || []).filter((e) => e.accuracy_weekly && e.accuracy_weekly.ALL).sort((a, b) => a.accuracy_weekly.ALL - b.accuracy_weekly.ALL);
console.log('experts with weekly accuracy:', rows.length);
const top = rows.slice(0, 10);
console.log('top 10 this season:', top.map((e) => `${e.accuracy_weekly.ALL}. ${e.name} (${e.source}) last yr ${e.accuracy_weekly_last_season ? e.accuracy_weekly_last_season.ALL : '-'}`).join(' | '));
// year-to-year stability of accuracy rank
const both = rows.filter((e) => e.accuracy_weekly_last_season && e.accuracy_weekly_last_season.ALL);
const rk = (a) => { const s = a.map((v, i) => [v, i]).sort((x, y) => x[0] - y[0]); const r = []; s.forEach(([, i], k) => (r[i] = k)); return r; };
const x = rk(both.map((e) => e.accuracy_weekly.ALL)), y = rk(both.map((e) => e.accuracy_weekly_last_season.ALL)), n = x.length;
const mx = x.reduce((s, v) => s + v, 0) / n, my = y.reduce((s, v) => s + v, 0) / n;
let c = 0, vx = 0, vy = 0; for (let i = 0; i < n; i++) { c += (x[i] - mx) * (y[i] - my); vx += (x[i] - mx) ** 2; vy += (y[i] - my) ** 2; }
console.log(`rank correlation this season vs last season (n=${n}): ${(c / Math.sqrt(vx * vy)).toFixed(2)}`);
const ids = top.map((e) => e.expert_id).join(':');
for (const pos of ['QB', 'WR']) {
  const a = await get(`/nfl/2026/consensus-rankings?position=${pos}&type=weekly&scoring=PPR`);
  const b = await get(`/nfl/2026/consensus-rankings?position=${pos}&type=weekly&scoring=PPR&filters=${ids}`);
  if (!a || !b) continue;
  console.log(`\n${pos} week ${a.week}: all experts n=${a.total_experts}, top-10 filter n=${b.total_experts}, filters echoed=${b.filters}`);
  const bm = new Map(b.players.map((p) => [p.player_id, p]));
  const diffs = a.players.slice(0, 40).map((p) => ({ n: p.player_name, all: +p.rank_ecr, top: bm.get(p.player_id) ? +bm.get(p.player_id).rank_ecr : null })).filter((d) => d.top != null && d.top !== d.all).sort((p, q) => Math.abs(q.all - q.top) - Math.abs(p.all - p.top));
  console.log('biggest moves:', diffs.slice(0, 8).map((d) => `${d.n} ${d.all}->${d.top}`).join(', '));
}
const pa = await get('/nfl/2026/projections?position=QB&week=14');
const pb = await get(`/nfl/2026/projections?position=QB&week=14&filters=${ids}`);
if (pa && pb) {
  console.log('\nprojections echo experts:', JSON.stringify(pb.experts), 'filters:', JSON.stringify(pb.filters));
  for (const p of pa.players.slice(0, 4)) { const q = pb.players.find((z) => z.fpid === p.fpid); console.log(p.name, 'all', p.stats.pass_yds, p.stats.points, '| filtered', q && q.stats.pass_yds, q && q.stats.points); }
}
// Past weeks: rankings and accuracy history
const h = await get(`/nfl/2025/consensus-rankings?position=QB&type=weekly&scoring=PPR&week=10&filters=${ids}`);
console.log('\n2025 week 10 filtered:', h ? `ok n=${h.total_experts} players=${h.players.length} week=${h.week} first=${h.players[0] && h.players[0].player_name}` : 'none');
const h2 = await get('/nfl/2026/consensus-rankings?position=QB&type=weekly&scoring=PPR&week=8');
console.log('2026 week 8:', h2 ? `ok n=${h2.total_experts} week=${h2.week} updated=${h2.last_updated}` : 'none');
const e25 = await get('/nfl/2025/rankings/experts?type=weekly');
console.log('2025 experts:', e25 ? `count=${e25.count} acc season=${e25.accuracy_weekly_season}` : 'none');
