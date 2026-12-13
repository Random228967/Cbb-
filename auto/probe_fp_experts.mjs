// One-off probe: what expert / accuracy data does the FantasyPros API expose?
const FP = 'https://api.fantasypros.com/public/v2/json', FH = { 'x-api-key': process.env.FANTASYPROS_API_KEY, accept: 'application/json' };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const show = (v, n = 1400) => String(JSON.stringify(v)).slice(0, n);
function shape(j) {
  if (!j || typeof j !== 'object') return show(j, 300);
  const out = {};
  for (const [k, v] of Object.entries(j)) {
    if (Array.isArray(v)) out[k] = `array(${v.length}) first=` + show(v[0], 900);
    else if (v && typeof v === 'object') out[k] = 'obj keys=' + Object.keys(v).slice(0, 25).join(',') + ' ' + show(v, 500);
    else out[k] = v;
  }
  return out;
}
async function get(path) {
  for (let a = 0; a < 3; a++) {
    const r = await fetch(FP + path, { headers: FH });
    if (r.status === 429) { await sleep(5000); continue; }
    const t = await r.text(); let j = null; try { j = JSON.parse(t); } catch {}
    console.log(`\n=== ${r.status} ${path}`);
    console.log(j ? JSON.stringify(shape(j), null, 1).slice(0, 4000) : t.slice(0, 400));
    await sleep(2200);
    return j;
  }
}
const paths = [
  '/nba/2026/rankings/experts',
  '/nba/2026/consensus-rankings?position=ALL&experts=true',
  '/nba/2026/consensus-rankings?position=ALL&type=weekly&experts=true',
  '/nba/2026/projections?type=daily&experts=true',
  '/nba/2026/rankings?position=ALL',
  '/nfl/2026/rankings/experts?type=weekly',
  '/nfl/2026/consensus-rankings?position=QB&type=weekly&scoring=PPR&experts=true',
  '/nfl/2026/projections?position=QB&week=15&experts=true',
  '/nba/2026/accuracy', '/nfl/2026/accuracy', '/nfl/accuracy', '/nba/experts', '/nfl/experts',
];
const got = {};
for (const p of paths) got[p] = await get(p);
for (const p of ['/nba/2026/rankings/experts', '/nfl/2026/rankings/experts?type=weekly']) {
  const j = got[p]; if (!j || !Array.isArray(j.experts)) continue;
  console.log(`\n--- all experts ${p} (accuracy_weekly_season=${show(j.accuracy_weekly_season, 200)})`);
  for (const e of j.experts.slice(0, 60)) console.log(e.expert_id, '|', e.name, '|', e.source, '|', Object.keys(e).filter((k) => /acc|rank|grade|score/i.test(k)).map((k) => k + '=' + show(e[k], 120)).join(' '), '| default=', show(e.default, 80));
}
// If any expert list came back, try a projections call filtered to a couple of expert ids
const ex = Object.values(got).flatMap((j) => (j && (j.experts || j.expert_list || j.data)) || []).filter((e) => e && (e.expert_id || e.id));
console.log('\nexpert ids seen:', ex.length, show(ex.slice(0, 5), 1500));
if (ex.length) {
  const ids = ex.slice(0, 2).map((e) => e.expert_id || e.id).join(':');
  await get(`/nba/2026/projections?type=daily&filters=${ids}`);
  await get(`/nfl/2026/projections?position=QB&week=15&filters=${ids}`);
}
