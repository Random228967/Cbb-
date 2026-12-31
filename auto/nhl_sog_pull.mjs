// Research only: free NHL game logs (skater shots, ice time, power play) from the NHL's public stats feed, for the shots on goal backtest. No Odds API calls.
import fs from 'node:fs'; import { gzipSync } from 'node:zlib';
const B = 'https://api.nhle.com/stats/rest/en/skater/', sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function J(u) { for (let a = 0; a < 6; a++) { try { const r = await fetch(u, { signal: AbortSignal.timeout(30000) }); if (r.ok) return await r.json(); if (a > 1) console.log("retry", r.status, (await r.text()).slice(0, 200)); } catch (e) { if (a > 1) console.log('retry', e.message); } await sleep(1500 * (a + 1)); } throw new Error('failed ' + u); }
const url = (rep, s, m, st) => `${B}${rep}?isAggregate=false&isGame=true&start=${st}&limit=100&sort=${encodeURIComponent('[{"property":"gameDate","direction":"ASC"},{"property":"playerId","direction":"ASC"}]')}&cayenneExp=${encodeURIComponent(`gameDate<="${m[1]} 23:59:59" and gameDate>="${m[0]}" and gameTypeId=2`)}`;
async function pull(rep, s, m) { const f = await J(url(rep, s, m, 0)), out = [...f.data], st = []; for (let i = 100; i < f.total; i += 100) st.push(i); for (let i = 0; i < st.length; i += 6) for (const p of await Promise.all(st.slice(i, i + 6).map((x) => J(url(rep, s, m, x))))) out.push(...p.data); if (out.length !== f.total) console.log('COUNT', rep, m[0], out.length, f.total); return out; }
fs.mkdirSync('research/nhl_sog', { recursive: true }); const H = ['season', 'date', 'game', 'player', 'name', 'pos', 'team', 'opp', 'home', 'shots', 'goals', 'toi', 'pptoi', 'ppshots'];
for (const s of ['20232024', '20242025', '20252026', '20262027']) {
  const y = +s.slice(0, 4), M = [[y, 9], [y, 10], [y, 11], [y, 12], [y + 1, 1], [y + 1, 2], [y + 1, 3], [y + 1, 4], [y + 1, 5]], rows = []; 
  for (const [a, b] of M) for (const [p, q] of [['01', '15'], ['16', String(new Date(Date.UTC(a, b, 0)).getUTCDate())]]) { const mm = String(b).padStart(2, '0'), m = [`${a}-${mm}-${p}`, `${a}-${mm}-${q}`]; if (m[0] > new Date().toISOString().slice(0, 10)) continue;
    const S = await pull('summary', s, m); if (!S.length) continue; const P = new Map((await pull('powerplay', s, m)).map((r) => [r.gameId + '_' + r.playerId, r]));
    for (const r of S) { const x = P.get(r.gameId + '_' + r.playerId) || {}; rows.push([s, r.gameDate, r.gameId, r.playerId, r.skaterFullName, r.positionCode, r.teamAbbrev, r.opponentTeamAbbrev, r.homeRoad === 'H' ? 1 : 0, r.shots, r.goals, Math.round(r.timeOnIcePerGame), x.ppTimeOnIce ?? '', x.ppShots ?? '']); } }
  const u = new Map(rows.map((r) => [r[2] + '_' + r[3], r])); console.log(s, rows.length, 'rows', u.size, 'unique', new Set(rows.map((r) => r[2])).size, 'games');
  fs.writeFileSync(`research/nhl_sog/${s}.csv.gz`, gzipSync([H, ...u.values()].map((r) => r.join(',')).join('\n')));
}
