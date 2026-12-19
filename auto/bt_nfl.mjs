// Dec 19 backtest: grade historical NFL prop snapshots against ESPN box scores (runs in Actions; ESPN is reachable there).
import fs from 'fs';
const rows = JSON.parse(fs.readFileSync('auto/bt_nfl_rows.json', 'utf8'));
const norm = (s) => (s || '').normalize('NFKD').replace(/[^\x00-\x7f]/g, '').toLowerCase().replace(/[^a-z ]/g, '').trim();
const get = async (u) => { try { return await (await fetch(u)).json(); } catch { return {}; } };
const days = [...new Set(rows.map((r) => r.commence_time.slice(0, 10)))];
const ids = new Set();
for (const d of days) {
  const base = new Date(d + 'T12:00:00Z');
  for (const off of [-1, 0, 1]) {
    const day = new Date(base.getTime() + off * 864e5).toISOString().slice(0, 10).replace(/-/g, '');
    const sb = await get(`https://site.api.espn.com/apis/site/v2/sports/football/nfl/scoreboard?dates=${day}`);
    for (const e of sb.events || []) if (e.status?.type?.completed) ids.add(e.id);
  }
}
const stats = new Map();
for (const id of ids) {
  const s = await get(`https://site.api.espn.com/apis/site/v2/sports/football/nfl/summary?event=${id}`);
  for (const team of s.boxscore?.players || []) for (const grp of team.statistics || []) for (const a of grp.athletes || []) {
    const k = norm(a.athlete?.displayName) + '|' + grp.name;
    const o = stats.get(k) || {}; (grp.labels || []).forEach((l, i) => (o[l] = a.stats?.[i])); stats.set(k, o);
  }
}
const MK = { player_pass_yds: ['passing', 'YDS'], player_rush_yds: ['rushing', 'YDS'], player_reception_yds: ['receiving', 'YDS'], player_receptions: ['receiving', 'REC'] };
let graded = 0, miss = 0;
for (const r of rows) {
  const [g, lab] = MK[r.mk];
  let v = stats.get(norm(r.player) + '|' + g)?.[lab];
  if (v == null) { miss++; r.actual = null; continue; }
  v = String(v).includes('/') ? Number(String(v).split('/').pop()) : Number(v);
  r.actual = v; graded++;
  r.hit = r.side === 'Over' ? v > r.line : v < r.line;
  r.push = v === r.line;
}
console.log('GAMES', ids.size, 'PLAYERS', stats.size, 'GRADED', graded, 'MISSING', miss);
console.log('BTROWS ' + JSON.stringify(rows));
