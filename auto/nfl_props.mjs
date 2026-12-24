// RESEARCH ONLY (Dec 24 2026, his yes): NFL player prop price history for the Unders test. OddsPapi free plan: /historical-odds costs no quota (3 s apart, 3 books a call).
// Writes to OUT (odds-data checkout): papi_props/nfl/<ET day>_<fixture>.json.gz, catalog.json. Resumable. No bets, no alerts, no Odds API credits. Env: FROM, TO, OUT, MAX_MIN.
import fs from 'node:fs'; import zlib from 'node:zlib';
const { ODDSPAPI_KEY: K, FROM, TO, OUT = 'od' } = process.env, END = Date.now() + Number(process.env.MAX_MIN || 20) * 60e3, D = `${OUT}/papi_props/nfl`; fs.mkdirSync(D, { recursive: true });
const sl = (ms) => new Promise((r) => setTimeout(r, ms)); let lastCall = 0;
const papi = async (p) => { for (let a = 0; a < 4; a++) { const w = lastCall + 3300 - Date.now(); if (w > 0) await sl(w); lastCall = Date.now(); try { const r = await fetch(`https://api.oddspapi.io/v4${p}${p.includes('?') ? '&' : '?'}apiKey=${encodeURIComponent(K)}`, { signal: AbortSignal.timeout(150000) }); if (r.ok) return await r.json(); console.log(p.slice(0, 80), 'HTTP', r.status); if (r.status === 404) return null; } catch (e) { console.log(p.slice(0, 80), String(e.name || e).slice(0, 60)); } await sl(5000 * (a + 1)); } return undefined; };
const etDay = (t) => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York' }).format(new Date(t));
for (const y of [...new Set([FROM, TO].map((x) => Number(x.slice(0, 4)) - (Number(x.slice(5, 7)) < 6 ? 1 : 0)))]) for (const [t, f] of [['stats_player', `stats_player_week_${y}`], ['snap_counts', `snap_counts_${y}`]]) try { const r = await fetch(`https://github.com/nflverse/nflverse-data/releases/download/${t}/${f}.csv`); console.log(f, r.status); if (r.ok) fs.writeFileSync(`${D}/${f}.csv.gz`, zlib.gzipSync(Buffer.from(await r.arrayBuffer()))); } catch (e) { console.log(f, e.message); }
const cat = `${D}/catalog.json`, C = fs.existsSync(cat) ? JSON.parse(fs.readFileSync(cat)) : { fx: {} };
const W = [[/Player Pass(ing)? Yards/i, 'PY'], [/Player Rush(ing)? Yards/i, 'RY'], [/Player Receiving Yards/i, 'CY'], [/Player Receptions/i, 'RC'], [/Player Rush(ing)? Attempts/i, 'RA'], [/Player (Passing|Pass) Attempts/i, 'PA'], [/Player (Passing |Pass )?Completions/i, 'PC']];
if (!C.mk || !Object.values(C.mk).some((v) => v[0] === 'PY')) { const M = await papi('/markets?sportId=14'); C.mk = {}; const nm = {};
  for (const m of M || []) { const n = m.marketName || ''; if (m.sportId != null && m.sportId !== 14) continue; if (/^Over Under Player/.test(n)) nm[n + ' / ' + m.period] = (nm[n + ' / ' + m.period] || 0) + 1; if (!/^Over Under Player/.test(n) || m.period !== 'result') continue; const w = W.find(([r]) => r.test(n)); if (!w || /\+|Longest/i.test(n)) continue; C.mk[m.marketId] = [w[1], m.handicap, m.outcomes.find((o) => o.outcomeName === 'Over')?.outcomeId, m.outcomes.find((o) => o.outcomeName === 'Under')?.outcomeId, n]; }
  console.log('market names', JSON.stringify(nm)); const u = {}; for (const v of Object.values(C.mk)) (u[v[0]] ||= new Set()).add(v[4]); for (const k in u) console.log(k, [...u[k]]); }
const P = await papi('/participants?sportId=14'); C.names = { ...(C.names || {}), ...Object.fromEntries(Object.entries(P || {}).map(([k, v]) => [k, v])) };
const days = []; for (let t = Date.parse(FROM + 'T17:00:00Z'); t <= Date.parse(TO + 'T17:00:00Z'); t += 864e5) days.push(new Date(t).toISOString().slice(0, 10));
for (let i = 0; i < days.length; i += 9) { const a = days[i], b = new Date(Date.parse(days[Math.min(i + 8, days.length - 1)] + 'T00:00:00Z') + 2 * 864e5).toISOString().slice(0, 10); if (C.fx[a + b]) continue; const F = await papi(`/fixtures?sportId=14&tournamentId=31&from=${a}&to=${b}`); if (Array.isArray(F)) C.fx[a + b] = F.map((f) => [f.fixtureId, f.startTime, f.trueStartTime, f.participant2Name, f.participant1Name, f.statusId]); }
fs.writeFileSync(cat, JSON.stringify(C));
const FX = [...new Map(Object.values(C.fx).flat().map((f) => [f[0], f])).values()].filter((f) => f[5] === 2 && days.includes(etDay(f[1]))).sort((a, b) => (a[1] < b[1] ? 1 : -1)); console.log('finished games', FX.length);
const HRS = [96, 48, 24, 12, 6, 3, 1.5, 0.75, 0.25, 0.03]; let n = 0, left = 0;
for (const f of FX) {
  const file = `${D}/${etDay(f[1])}_${f[0]}.json.gz`; if (fs.existsSync(file) && JSON.parse(zlib.gunzipSync(fs.readFileSync(file))).v === 2) continue; if (Date.now() > END) { left++; continue; }
  const T = HRS.map((h) => Date.parse(f[1]) - h * 36e5), rows = {}, pn = {}; let ok = true;
  for (const bk of ['draftkings,fanduel,fanatics', 'betmgm,caesars,betrivers', 'pinnacle']) {
    const H = await papi(`/historical-odds?fixtureId=${f[0]}&bookmakers=${bk}`); if (H === undefined) { ok = false; break; }
    for (const [b, x] of Object.entries(H?.bookmakers || {})) for (const [mid, m] of Object.entries(x.markets || {})) { const c = C.mk[mid]; if (!c) continue;
      const S = {}; for (const [side, oid] of [[0, c[2]], [1, c[3]]]) for (const [pid, L] of Object.entries(m.outcomes?.[oid]?.players || {})) { if (L[0]?.playerName) pn[pid] = L[0].playerName;
        const v = T.map(() => null); for (let i = 0; i < T.length; i++) { let q = null, qt = -1; for (const e of L) { const t = Date.parse(e.createdAt); if (t <= T[i] && t >= qt) { q = e; qt = t; } } if (q && q.active && q.price > 1.01) v[i] = q.price; } (S[pid] ||= [null, null])[side] = v; }
      for (const [pid, s] of Object.entries(S)) if (s[0] && s[1] && s[0].some((q, i) => q && s[1][i])) rows[`${pid}|${c[0]}|${c[1]}|${b}`] = s; }
  }
  if (!ok) { left++; continue; }
  const names = {}; for (const k of Object.keys(rows)) { const p = k.split('|')[0]; names[p] = pn[p] || C.names[p] || C.names[String(1e12 + Number(p))] || null; }
  fs.writeFileSync(file, zlib.gzipSync(JSON.stringify({ v: 2, id: f[0], tip: f[1], home: f[4], away: f[3], hrs: HRS, names, rows }))); n++; console.log(etDay(f[1]), f[3], '-', f[4], Object.keys(rows).length, 'price rows', Object.values(names).filter(Boolean).length + '/' + Object.keys(names).length, 'names');
}
console.log(`games saved ${n}, still to do ${left}, total ${FX.length}`); fs.writeFileSync('/tmp/left', String(left));
