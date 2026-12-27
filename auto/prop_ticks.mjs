// RESEARCH ONLY (Dec 27 2026): how long NBA prop prices last, from OddsPapi's time-stamped price history (settled games, no quota cost, no Odds API credits). Never bets, never alerts.
// Per player and stat, two start times: A = first of the usual saved times (12, 10, 8 ... h before tip) with 3+ US books on one line; B = the first minute that was ever true (last 48 h).
// Saves every book's two-sided prices at 0, 1, 2, 3, 5, 10, 15, 20, 30, 45, 60, 90 and 120 minutes after each. -> odds-data papi_props/life/<date>_<id>.json.gz
import fs from 'node:fs'; import zlib from 'node:zlib';
const { ODDSPAPI_KEY: K, FROM, TO, OUT = 'od' } = process.env, END = Date.now() + Number(process.env.MAX_MIN || 20) * 60e3, D = `${OUT}/papi_props`, G = `${D}/life`; fs.mkdirSync(G, { recursive: true });
const C = JSON.parse(fs.readFileSync(`${D}/catalog.json`)), HRS = [12, 10, 8, 6, 5, 4, 3, 2, 1.5], OFF = [0, 1, 2, 3, 5, 10, 15, 20, 30, 45, 60, 90, 120], sl = (ms) => new Promise((r) => setTimeout(r, ms)); let last = 0;
const papi = async (p) => { for (let a = 0; a < 4; a++) { const w = last + 3300 - Date.now(); if (w > 0) await sl(w); last = Date.now(); try { const r = await fetch(`https://api.oddspapi.io/v4${p}&apiKey=${encodeURIComponent(K)}`, { signal: AbortSignal.timeout(120000) }); if (r.ok) return await r.json(); console.log('HTTP', r.status); if (r.status === 404) return null; } catch (e) { console.log(String(e.name)); } await sl(5000 * (a + 1)); } return undefined; };
const etDay = (t) => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York' }).format(new Date(t));
const FX = [...new Map(Object.values(C.fx).flat().map((f) => [f[0], f])).values()].filter((f) => f[5] === 2 && etDay(f[1]) >= FROM && etDay(f[1]) <= TO).sort((a, b) => (a[1] < b[1] ? 1 : -1)); let n = 0, left = 0;
for (const f of FX) {
  const file = `${G}/${etDay(f[1])}_${f[0]}.json.gz`; if (fs.existsSync(file)) continue; if (Date.now() > END) { left++; continue; }
  const tip = Date.parse(f[1]), X = {}; let ok = true;   // X[player|stat][line][book] = [over events, under events], event = [time, price or 0]
  for (const bk of ['draftkings,fanduel,fanatics', 'betmgm,caesars,betrivers', 'pinnacle']) { const H = await papi(`/historical-odds?fixtureId=${f[0]}&bookmakers=${bk}`); if (H === undefined) { ok = false; break; }
    for (const [b, x] of Object.entries(H?.bookmakers || {})) for (const [mid, m] of Object.entries(x.markets || {})) { const c = C.mk[mid]; if (!c) continue;
      for (const [s, oid] of [[0, c[2]], [1, c[3]]]) for (const [pid, L] of Object.entries(m.outcomes?.[oid]?.players || {})) { const e = L.map((q) => [Date.parse(q.createdAt), q.active && q.price > 1.01 ? q.price : 0]).filter((q) => q[0] <= tip).sort((a, z) => a[0] - z[0]); if (e.length) (((X[`${pid}|${c[0]}`] ||= {})[c[1]] ||= {})[b] ||= [null, null])[s] = e; } } }
  if (!ok) continue;
  const at = (e, t) => { if (!e || !e.length || e[0][0] > t) return 0; let a = 0, z = e.length - 1; while (a < z) { const m = (a + z + 1) >> 1; if (e[m][0] <= t) a = m; else z = m - 1; } return e[a][1]; };
  const snap = (LS, t) => { const o = {}; for (const [L, B] of Object.entries(LS)) for (const [b, s] of Object.entries(B)) { const p = at(s[0], t), q = at(s[1], t); if (p && q) (o[L] ||= {})[b] = [p, q]; } return o; };
  const three = (LS, t) => Object.values(snap(LS, t)).some((B) => Object.keys(B).filter((b) => b !== 'pinnacle').length >= 3), rows = {};
  for (const [ps, LS] of Object.entries(X)) {
    const h = HRS.find((q) => three(LS, tip - q * 36e5)), T = [...new Set(Object.values(LS).flatMap((B) => Object.values(B).flatMap((s) => [...(s[0] || []), ...(s[1] || [])].map((e) => e[0]))))].filter((t) => t >= tip - 48 * 36e5).sort((a, b) => a - b), b0 = T.find((t) => three(LS, t));
    if (h == null && b0 == null) continue; const z = (t) => OFF.map((m) => (t + m * 60e3 <= tip - 6e4 ? snap(LS, t + m * 60e3) : null));
    rows[ps] = { h: h ?? null, A: h == null ? null : z(tip - h * 36e5), b: b0 == null ? null : Math.round((tip - b0) / 6e4), B: b0 == null ? null : z(b0) };
  }
  fs.writeFileSync(file, zlib.gzipSync(JSON.stringify({ id: f[0], tip: f[1], home: f[4], away: f[3], off: OFF, rows }))); n++; console.log(etDay(f[1]), f[3], '-', f[4], Object.keys(rows).length, 'props', Math.round(fs.statSync(file).size / 1024) + 'k');
}
console.log(`life games ${n}, left ${left}`); fs.writeFileSync('/tmp/left', String(left));
