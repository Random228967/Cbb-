// RESEARCH ONLY (Dec 21 2026): season-long NBA prop price history for the BET NOW backtest. OddsPapi free plan: /historical-odds costs no quota
// (3 s apart, 3 books per call, settled games only). Writes to OUT (a checkout of odds-data): papi_props/<date>_<fixture>.json.gz, papi_props/fp/<date>.json,
// papi_props/box/<date>.json. Resumable: finished games are skipped. Env: FROM, TO (YYYY-MM-DD, ET game days), OUT, MAX_MIN, SEASON (FantasyPros season year).
import fs from 'node:fs'; import zlib from 'node:zlib';
const { ODDSPAPI_KEY: K, FANTASYPROS_API_KEY: FPK, FROM, TO, OUT = 'od' } = process.env, END = Date.now() + Number(process.env.MAX_MIN || 20) * 60e3, SEASON = process.env.SEASON || '2026';
const D = `${OUT}/papi_props`; for (const x of ['', '/fp', '/box']) fs.mkdirSync(D + x, { recursive: true });
const sl = (ms) => new Promise((r) => setTimeout(r, ms)); let lastCall = 0;
const papi = async (p) => { for (let a = 0; a < 4; a++) { const w = lastCall + 3300 - Date.now(); if (w > 0) await sl(w); lastCall = Date.now(); try { const r = await fetch(`https://api.oddspapi.io/v4${p}${p.includes('?') ? '&' : '?'}apiKey=${encodeURIComponent(K)}`, { signal: AbortSignal.timeout(120000) }); if (r.ok) return await r.json(); console.log(p.slice(0, 80), 'HTTP', r.status); if (r.status === 404) return null; } catch (e) { console.log(p.slice(0, 80), String(e.name || e).slice(0, 60)); } await sl(5000 * (a + 1)); } return undefined; };
const J = async (u, h) => { for (let a = 0; a < 3; a++) { try { const r = await fetch(u, { headers: h || {}, signal: AbortSignal.timeout(25000) }); if (r.ok) return await r.json(); } catch (e) { /* retry */ } await sl(3000); } return null; };
const etDay = (t) => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York' }).format(new Date(t));
const days = []; for (let t = Date.parse(FROM + 'T17:00:00Z'); t <= Date.parse(TO + 'T17:00:00Z'); t += 864e5) days.push(new Date(t).toISOString().slice(0, 10));
for (const d of days) {   // projections (as the site last showed them that day) and box scores
  if (!fs.existsSync(`${D}/fp/${d}.json`)) { const j = await J(`https://api.fantasypros.com/public/v2/json/nba/${SEASON}/projections?type=daily&date=${d}`, { 'x-api-key': FPK }); await sl(2200); if (j?.player) fs.writeFileSync(`${D}/fp/${d}.json`, JSON.stringify({ date: j.date, updated: j.last_updated_ts, p: j.player.filter((p) => Number(p.minutes) >= 10).map((p) => [p.name, p.team_id, Number(p.points), Number(p.rebounds), Number(p.assists), Number(p.three_points_made), Number(p.minutes)]) })); }
  if (!fs.existsSync(`${D}/box/${d}.json`)) { const sb = await J(`https://site.api.espn.com/apis/site/v2/sports/basketball/nba/scoreboard?dates=${d.replace(/-/g, '')}`), out = []; let all = !!sb;
    for (const e of sb?.events || []) { if (!e.competitions?.[0]?.status?.type?.completed) { all = false; continue; } const s = await J(`https://site.api.espn.com/apis/site/v2/sports/basketball/nba/summary?event=${e.id}`); if (!s) { all = false; continue; }
      for (const t of s.boxscore?.players || []) for (const g of t.statistics || []) for (const a of g.athletes || []) { const v = Object.fromEntries((g.labels || []).map((l, i) => [l, a.stats?.[i]])); out.push([e.date, t.team?.abbreviation, a.athlete?.displayName, parseInt(v.PTS) || 0, parseInt(v.REB) || 0, parseInt(v.AST) || 0, parseInt(v['3PT']) || 0, parseInt(v.MIN) || 0]); } }
    if (all) fs.writeFileSync(`${D}/box/${d}.json`, JSON.stringify(out)); }
}
console.log('projection days', fs.readdirSync(D + '/fp').length, 'box days', fs.readdirSync(D + '/box').length);
const cat = `${D}/catalog.json`; let C = fs.existsSync(cat) ? JSON.parse(fs.readFileSync(cat)) : { fx: {} };
if (!C.mk) { const M = await papi('/markets?sportId=11'), W = { 'playertotals-points': 'P', 'playertotals-rebounds': 'R', 'playertotals-assists': 'A' }; C.mk = {};
  for (const m of M || []) { const n = m.marketName; if (m.period !== 'result' || !/^Over Under Player (Points|Rebounds|Assists|3 Point FG) \(incl/.test(n)) continue; C.mk[m.marketId] = [W[m.marketType] || (/3 Point/.test(n) ? 'T' : '?'), m.handicap, m.outcomes.find((o) => o.outcomeName === 'Over')?.outcomeId, m.outcomes.find((o) => o.outcomeName === 'Under')?.outcomeId]; } }
const P = await papi('/participants?sportId=11'); C.names = { ...(C.names || {}), ...Object.fromEntries(Object.entries(P || {}).filter(([k]) => k.length === 13).map(([k, v]) => [String(Number(k) - 1e12), v])) };
for (let i = 0; i < days.length; i += 28) { const a = days[i], b = new Date(Date.parse((days[Math.min(i + 27, days.length - 1)]) + 'T00:00:00Z') + 2 * 864e5).toISOString().slice(0, 10); if (C.fx[a + b]) continue; const F = await papi(`/fixtures?tournamentId=132&from=${a}&to=${b}`); if (Array.isArray(F)) C.fx[a + b] = F.map((f) => [f.fixtureId, f.startTime, f.trueStartTime, f.participant2Name, f.participant1Name, f.statusId]); }
fs.writeFileSync(cat, JSON.stringify(C));
const FX = [...new Map(Object.values(C.fx).flat().map((f) => [f[0], f])).values()].filter((f) => f[5] === 2 && days.includes(etDay(f[1]))).sort((a, b) => (a[1] < b[1] ? 1 : -1));   // newest first
const HRS = [12, 10, 8, 6, 5, 4, 3, 2, 1.5, 1, 0.75, 0.5, 0.25, 0.03]; let n = 0, left = 0;
for (const f of FX) {
  const file = `${D}/${etDay(f[1])}_${f[0]}.json.gz`; if (fs.existsSync(file)) continue; if (Date.now() > END) { left++; continue; }
  const tip = Date.parse(f[1]), T = HRS.map((h) => tip - h * 36e5), rows = {}; let ok = true;   // scheduled start: never later than the real tip-off
  for (const bk of ['draftkings,fanduel,fanatics', 'betmgm,caesars,betrivers', 'pinnacle']) {
    const H = await papi(`/historical-odds?fixtureId=${f[0]}&bookmakers=${bk}`); if (H === undefined) { ok = false; break; }
    for (const [b, x] of Object.entries(H?.bookmakers || {})) for (const [mid, m] of Object.entries(x.markets || {})) { const c = C.mk[mid]; if (!c) continue;
      const S = {}; for (const [side, oid] of [[0, c[2]], [1, c[3]]]) for (const [pid, L] of Object.entries(m.outcomes?.[oid]?.players || {})) {
        const v = T.map(() => null); for (let i = 0; i < T.length; i++) { let q = null, qt = -1; for (const e of L) { const t = Date.parse(e.createdAt); if (t <= T[i] && t >= qt) { q = e; qt = t; } } if (q && q.active && q.price > 1.01) v[i] = q.price; } (S[pid] ||= [null, null])[side] = v; }
      for (const [pid, s] of Object.entries(S)) if (s[0] && s[1] && s[0].some((q, i) => q && s[1][i])) rows[`${pid}|${c[0]}|${c[1]}|${b}`] = s; }
  }
  if (!ok) continue;
  fs.writeFileSync(file, zlib.gzipSync(JSON.stringify({ id: f[0], tip: f[1], home: f[4], away: f[3], hrs: HRS, rows }))); n++; console.log(etDay(f[1]), f[3], '-', f[4], Object.keys(rows).length, 'price rows');
}
console.log(`games saved ${n}, still to do ${left}, total ${FX.length}`); fs.writeFileSync('/tmp/left', String(left));
