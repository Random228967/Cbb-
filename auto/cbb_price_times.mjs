// RESEARCH ONLY (Dec 28 2026): time-stamped DraftKings / FanDuel / Pinnacle men's college totals from OddsPapi history (settled games, no Odds API credits). Never bets, never alerts.
// Run by season-props.yml (script=cbb_price_times.mjs). One file per game: every change of each book's main total in the 48 h before tip. -> odds-data papi_cbb/times/<date>_<id>.json
import fs from 'node:fs';
const { ODDSPAPI_KEY: K, FROM, TO, OUT = 'od' } = process.env, END = Date.now() + Number(process.env.MAX_MIN || 10) * 60e3, D = `${OUT}/papi_cbb`, G = `${D}/times`; fs.mkdirSync(G, { recursive: true });
const sl = (ms) => new Promise((r) => setTimeout(r, ms)); let last = 0;
const papi = async (p) => { for (let a = 0; a < 4; a++) { const w = last + 3300 - Date.now(); if (w > 0) await sl(w); last = Date.now(); try { const r = await fetch(`https://api.oddspapi.io/v4${p}&apiKey=${encodeURIComponent(K)}`, { signal: AbortSignal.timeout(120000) }); if (r.ok) return await r.json(); console.log('HTTP', r.status); if (r.status === 404) return null; } catch (e) { console.log(String(e.name)); } await sl(5000 * (a + 1)); } return undefined; };
const etDay = (t) => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York' }).format(new Date(t));
const cf = `${D}/catalog.json`, C = JSON.parse(fs.readFileSync(cf));
if (!C.fx['2026-12-20']) { const F = await papi('/fixtures?tournamentId=648&from=2026-12-20&to=2026-12-29'); if (Array.isArray(F)) { C.fx['2026-12-20'] = F.filter((f) => f.externalProviders?.pinnacleId && f.statusId === 2).map((f) => [f.fixtureId, f.startTime, f.participant1Name, f.participant2Name]); fs.writeFileSync(cf, JSON.stringify(C)); } }
const h = (s) => { let x = 7; for (const c of s) x = (x * 31 + c.charCodeAt(0)) >>> 0; return x; };
const FX = [...new Map(Object.values(C.fx).flat().map((f) => [f[0], f])).values()].filter((f) => etDay(f[1]) >= FROM && etDay(f[1]) <= TO).sort((a, b) => h(a[0]) - h(b[0]));   // fixed random order, so a part is a fair sample
let n = 0, left = 0;
for (const f of FX) {
  const file = `${G}/${etDay(f[1])}_${f[0]}.json`; if (fs.existsSync(file)) continue; if (Date.now() > END) { left++; continue; }
  const tip = Date.parse(f[1]), H = await papi(`/historical-odds?fixtureId=${f[0]}&bookmakers=draftkings,fanduel,pinnacle`); if (H === undefined) { left++; continue; }
  const books = {};
  for (const [b, x] of Object.entries(H?.bookmakers || {})) {
    const E = [], now = {};   // events [time, line, side, price]
    for (const [mid, m] of Object.entries(x.markets || {})) { const c = C.mk[mid]; if (!c || c[0] !== 't') continue; for (const s of [0, 1]) for (const q of m.outcomes?.[c[2 + s]]?.players?.['0'] || []) { const t = Date.parse(q.createdAt); if (t <= tip) E.push([t, c[1], s, q.active && q.price > 1.01 ? q.price : 0]); } }
    E.sort((a, z) => a[0] - z[0]); const R = []; let was = '';
    for (let i = 0; i < E.length; i++) { const [t, L, s, p] = E[i]; (now[L] ||= [0, 0])[s] = p; if (i + 1 < E.length && E[i + 1][0] - t < 2000) continue;   // changes sent together are read together
      let best = null, prev = null, bad = 0; for (const [l, [o, u]] of Object.entries(now).map(([l, v]) => [Number(l), v]).sort((a, z) => a[0] - z[0])) { if (!o || !u) continue; const pr = (1 / o) / (1 / o + 1 / u); if (prev != null && pr >= prev + 0.02) bad = 1; prev = pr; if (!best || Math.abs(pr - 0.5) < Math.abs(best[3] - 0.5)) best = [l, o, u, pr]; }
      const r = best ? [best[0], best[1], best[2], bad] : [0, 0, 0, 0], k = r.join(); if (k !== was) { was = k; R.push([Math.round(t / 1000), ...r]); } }
    if (R.length) { const c0 = tip / 1000 - 48 * 3600, i = R.findLastIndex((r) => r[0] <= c0); books[b] = R.slice(Math.max(0, i)); }
  }
  fs.writeFileSync(file, JSON.stringify({ id: f[0], tip: f[1], p1: f[2], p2: f[3], books })); n++; if (n % 25 === 0) console.log(n, etDay(f[1]));
}
console.log(`games ${n}, left ${left} of ${FX.length}`); fs.writeFileSync('/tmp/left', String(left));
