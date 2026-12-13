// Probe 3: which of the top-10 analysts actually publish NFL stat projections, and is the filtered number biased?
const FP = 'https://api.fantasypros.com/public/v2/json', FH = { 'x-api-key': process.env.FANTASYPROS_API_KEY, accept: 'application/json' };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function get(path) { for (let a = 0; a < 3; a++) { const r = await fetch(FP + path, { headers: FH }); if (r.status === 429) { await sleep(5000); continue; } await sleep(2200); return r.ok ? r.json() : null; } }
const med = (a) => { const s = [...a].sort((x, y) => x - y); return s.length ? s[Math.floor(s.length / 2)] : null; };
const ex = await get('/nfl/2026/rankings/experts?type=weekly');
const acc = (e) => (e.accuracy_weekly && e.accuracy_weekly.ALL) || null;
const top = ex.experts.filter(acc).sort((a, b) => acc(a) - acc(b)).slice(0, 10);
const all = await get('/nfl/2026/projections?position=WR&week=14');
const A = new Map(all.players.map((p) => [p.fpid, p.stats]));
const starters = all.players.filter((p) => p.stats.rec_yds >= 45).map((p) => p.fpid), fringe = all.players.filter((p) => p.stats.rec_yds > 5 && p.stats.rec_yds < 25).map((p) => p.fpid);
console.log('all-analyst WR rows', all.players.length, 'starters', starters.length, 'fringe', fringe.length, 'echo', JSON.stringify(all.experts || null).slice(0, 200));
const summarize = (label, j) => {
  if (!j || !j.players) { console.log(label, 'no data'); return; }
  const T = new Map(j.players.map((p) => [p.fpid, p.stats]));
  const r = (ids) => med(ids.filter((i) => T.get(i) && A.get(i).rec_yds).map((i) => T.get(i).rec_yds / A.get(i).rec_yds));
  const same = j.players.filter((p) => A.get(p.fpid) && A.get(p.fpid).rec_yds === p.stats.rec_yds).length;
  const zero = j.players.filter((p) => !p.stats.rec_yds).length;
  console.log(label.padEnd(40), 'rows', String(j.players.length).padStart(4), '| identical to all', String(same).padStart(4), '| zero', String(zero).padStart(4), '| starters ratio', r(starters)?.toFixed(2), '| fringe ratio', r(fringe)?.toFixed(2));
};
summarize('TOP-10 combined', await get(`/nfl/2026/projections?position=WR&week=14&filters=${top.map((e) => e.expert_id).join(':')}`));
for (const e of top) summarize(`${acc(e)}. ${e.name} (${e.source})`, await get(`/nfl/2026/projections?position=WR&week=14&filters=${e.expert_id}`));
// does the projection call accept a filter of experts that do publish? try well-known projection sources by name among all experts
const named = ex.experts.filter((e) => /numberfire|espn|cbs|fftoday|nfl\.com|pro football focus|fantasypros/i.test(e.source)).slice(0, 6);
for (const e of named) summarize(`(src) ${e.name} (${e.source}) acc ${acc(e)}`, await get(`/nfl/2026/projections?position=WR&week=14&filters=${e.expert_id}`));
