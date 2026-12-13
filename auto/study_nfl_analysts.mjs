// Free study (FantasyPros only, no Odds API credits): do the most accurate analysts (picked by LAST season's accuracy, so no
// look-ahead) beat the full consensus at predicting this season's weekly fantasy points? And when they disagree by 3+ spots / 15%+,
// who was right? Weeks 1..13 of 2026, QB/RB/WR/TE, PPR.
const FP = 'https://api.fantasypros.com/public/v2/json', FH = { 'x-api-key': process.env.FANTASYPROS_API_KEY, accept: 'application/json' };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function get(path) { for (let a = 0; a < 4; a++) { const r = await fetch(FP + path, { headers: FH }); if (r.status === 429) { await sleep(6000); continue; } await sleep(1800); if (!r.ok) { console.log('HTTP', r.status, path); return null; } return r.json(); } return null; }
const ex25 = await get('/nfl/2025/rankings/experts?type=weekly');
const acc = (e) => (e.accuracy_weekly && e.accuracy_weekly.ALL) || null;
const top = (ex25?.experts || []).filter(acc).sort((a, b) => acc(a) - acc(b)).slice(0, 10);
console.log('top-10 by 2025 weekly accuracy:', top.map((e) => e.name).join(', '));
const ids = top.map((e) => e.expert_id).join(':');
// actual points: discover the shape once
const probe = await get('/nfl/2026/player-points?week=1&position=WR&scoring=PPR');
console.log('player-points keys:', probe && Object.keys(probe).join(','), '| sample:', JSON.stringify(probe && (probe.players || probe.data || [])[0]).slice(0, 500));
const PTS = {};   // pos -> season player-points (has a per-week map)
for (const pos of ['QB', 'RB', 'WR', 'TE']) PTS[pos] = await get(`/nfl/2026/player-points?position=${pos}&scoring=PPR`);
const ptsOf = (pos, w) => { const m = new Map(); for (const p of (PTS[pos] && PTS[pos].players) || []) { const v = Number(p.weeks && p.weeks[w]); if (Number.isFinite(v)) m.set(String(p.player_id), v); } return m; };
const rows = [];
for (let w = 1; w <= 13; w++) for (const pos of ['QB', 'RB', 'WR', 'TE']) {
  const A = await get(`/nfl/2026/consensus-rankings?position=${pos}&type=weekly&scoring=PPR&week=${w}`);
  const T = await get(`/nfl/2026/consensus-rankings?position=${pos}&type=weekly&scoring=PPR&week=${w}&filters=${ids}`);
  const P = ptsOf(pos, w);
  if (!A || !T || !P.size) { console.log('skip', w, pos, !!A, !!T, P.size); continue; }
  const tm = new Map(T.players.map((p) => [String(p.player_id), Number(p.rank_ecr)]));
  const depth = { QB: 24, RB: 36, WR: 48, TE: 18 }[pos];
  const pl = A.players.filter((p) => Number(p.rank_ecr) <= depth && tm.has(String(p.player_id)) && P.has(String(p.player_id)));
  // actual rank within this pool
  const act = [...pl].sort((a, b) => P.get(String(b.player_id)) - P.get(String(a.player_id)));
  const ar = new Map(act.map((p, i) => [String(p.player_id), i + 1]));
  for (const p of pl) rows.push({ w, pos, name: p.player_name, all: Number(p.rank_ecr), top: tm.get(String(p.player_id)), actual: ar.get(String(p.player_id)), pts: P.get(String(p.player_id)), nA: A.total_experts, nT: T.total_experts });
}
console.log('player-weeks:', rows.length);
const spear = (xs, ys) => { const n = xs.length, mx = xs.reduce((a, b) => a + b) / n, my = ys.reduce((a, b) => a + b) / n; let c = 0, vx = 0, vy = 0; for (let i = 0; i < n; i++) { c += (xs[i] - mx) * (ys[i] - my); vx += (xs[i] - mx) ** 2; vy += (ys[i] - my) ** 2; } return c / Math.sqrt(vx * vy); };
for (const pos of ['QB', 'RB', 'WR', 'TE', 'ALL']) {
  const R = rows.filter((r) => pos === 'ALL' || r.pos === pos); if (R.length < 20) continue;
  const eA = R.reduce((s, r) => s + Math.abs(r.all - r.actual), 0) / R.length, eT = R.reduce((s, r) => s + Math.abs(r.top - r.actual), 0) / R.length;
  console.log(`${pos.padEnd(3)} n=${R.length}  avg rank miss: all ${eA.toFixed(2)} vs top-10 ${eT.toFixed(2)}  | corr with actual: all ${spear(R.map((r) => r.all), R.map((r) => r.actual)).toFixed(3)} top ${spear(R.map((r) => r.top), R.map((r) => r.actual)).toFixed(3)}`);
}
for (const [mv, rel] of [[1, 0], [2, 0.1], [3, 0.15], [5, 0.25]]) {
  const D = rows.filter((r) => Math.abs(r.all - r.top) >= mv && Math.abs(r.all - r.top) / r.all >= rel);
  // "top right" = actual finish landed on the top-10's side of the consensus
  const right = D.filter((r) => Math.sign(r.all - r.top) === Math.sign(r.all - r.actual)).length, wrong = D.filter((r) => Math.sign(r.all - r.top) === -Math.sign(r.all - r.actual)).length;
  console.log(`disagree >= ${mv} spots & ${rel * 100}%: n=${D.length}, actual finish on top-10's side ${right}, on consensus side ${wrong} -> ${(100 * right / Math.max(right + wrong, 1)).toFixed(1)}%`);
}
