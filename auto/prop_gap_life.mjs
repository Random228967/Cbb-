// RESEARCH ONLY (Dec 22 2026, S6): minute-by-minute replay of off-market NBA props at DraftKings / FanDuel / Fanatics from OddsPapi history (no quota cost).
// For every minute 10 h -> 5 min before tip: fair value from the other books (same formula as price_search.py). Records each episode where our price is 5%+ better than fair:
// start, how many minutes the same line+price (within 3 cents) stayed up, and how long since that book last changed (stale check). -> odds-data papi_props/gaps/<date>_<id>.json
import fs from 'node:fs'; import zlib from 'node:zlib';
const { ODDSPAPI_KEY: K, FROM, TO, OUT = 'od' } = process.env, END = Date.now() + Number(process.env.MAX_MIN || 20) * 60e3, D = `${OUT}/papi_props`, G = `${D}/gaps`; fs.mkdirSync(G, { recursive: true });
const C = JSON.parse(fs.readFileSync(`${D}/catalog.json`)), MINE = ['draftkings', 'fanduel', 'fanatics'], VK = { P: 2.2, R: 1.3, A: 1.4, T: 1.3 }, sl = (ms) => new Promise((r) => setTimeout(r, ms)); let last = 0;
const papi = async (p) => { for (let a = 0; a < 4; a++) { const w = last + 3300 - Date.now(); if (w > 0) await sl(w); last = Date.now(); try { const r = await fetch(`https://api.oddspapi.io/v4${p}&apiKey=${encodeURIComponent(K)}`, { signal: AbortSignal.timeout(120000) }); if (r.ok) return await r.json(); console.log('HTTP', r.status); if (r.status === 404) return null; } catch (e) { console.log(String(e.name)); } await sl(5000 * (a + 1)); } return undefined; };
const Phi = (z) => { const t = 1 / (1 + 0.2316419 * Math.abs(z)), d = 0.3989423 * Math.exp(-z * z / 2), p = d * t * (0.3193815 + t * (-0.3565638 + t * (1.781478 + t * (-1.821256 + t * 1.330274)))); return z > 0 ? 1 - p : p; };
const inv = (p) => { let a = -5, b = 5; for (let i = 0; i < 40; i++) { const m = (a + b) / 2; if (Phi(m) < p) a = m; else b = m; } return (a + b) / 2; };
const Z = Array.from({ length: 1001 }, (_, i) => inv(Math.min(0.97, Math.max(0.03, i / 1000)))), sd = (m, k) => Math.sqrt(k * Math.max(m, 0.3) + (0.15 * m) ** 2), mu = (L, po, k) => { let m = L; const z = Z[Math.round(po * 1000)]; for (let i = 0; i < 4; i++) m = L + z * sd(m, k); return m; };
const med = (a) => { const s = [...a].sort((x, y) => x - y), n = s.length; return n % 2 ? s[(n - 1) / 2] : (s[n / 2 - 1] + s[n / 2]) / 2; }, etDay = (t) => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York' }).format(new Date(t));
const FX = [...new Map(Object.values(C.fx).flat().map((f) => [f[0], f])).values()].filter((f) => f[5] === 2 && etDay(f[1]) >= FROM && etDay(f[1]) <= TO).sort((a, b) => (a[1] < b[1] ? 1 : -1)); let n = 0, left = 0;
for (const f of FX) {
  const file = `${G}/${etDay(f[1])}_${f[0]}.json`; if (fs.existsSync(file)) continue; if (Date.now() > END) { left++; continue; }
  const tip = Date.parse(f[1]), T0 = tip - 10 * 36e5, N = 595, X = {}; let ok = true;   // X[player|stat][book][line] = [over[], under[], lastChangeMinute[]] per minute
  for (const bk of ['draftkings,fanduel,fanatics', 'betmgm,caesars,betrivers', 'pinnacle']) { const H = await papi(`/historical-odds?fixtureId=${f[0]}&bookmakers=${bk}`); if (H === undefined) { ok = false; break; }
    for (const [b, x] of Object.entries(H?.bookmakers || {})) for (const [mid, m] of Object.entries(x.markets || {})) { const c = C.mk[mid]; if (!c) continue;
      for (const [s, oid] of [[0, c[2]], [1, c[3]]]) for (const [pid, L] of Object.entries(m.outcomes?.[oid]?.players || {})) {
        const e = L.map((q) => [Date.parse(q.createdAt), q.active && q.price > 1.01 ? q.price : 0]).filter((q) => q[0] <= tip).sort((a, z) => a[0] - z[0]); if (!e.length) continue;
        const v = new Float32Array(N), ch = new Int32Array(N); let i = -1; for (let t = 0; t < N; t++) { const at = T0 + t * 60e3; while (i + 1 < e.length && e[i + 1][0] <= at) i++; v[t] = i < 0 ? 0 : e[i][1]; ch[t] = i < 0 ? -1 : Math.round((at - e[i][0]) / 60e3); }
        ((((X[`${pid}|${c[0]}`] ||= {})[b] ||= {})[c[1]]) ||= [null, null])[s] = [v, ch]; } } }
  if (!ok) continue; const eps = [];
  for (const [ps, B] of Object.entries(X)) { const k = VK[ps.split('|')[1]], main = {};
    for (const [b, LS] of Object.entries(B)) { const a = new Array(N).fill(null); for (const [L, s] of Object.entries(LS)) { if (!s[0] || !s[1]) continue; for (let t = 0; t < N; t++) { const o = s[0][0][t], u = s[1][0][t]; if (!o || !u) continue; const po = (1 / o) / (1 / o + 1 / u); if (!a[t] || Math.abs(po - 0.5) < Math.abs(a[t][1] - 0.5)) a[t] = [Number(L), po, o, u, Math.min(s[0][1][t], s[1][1][t])]; } } main[b] = a; }
    for (const b of MINE) { if (!main[b]) continue; const oth = Object.keys(main).filter((c) => c !== b), cur = [null, null];
      for (let t = 0; t < N; t++) { const q = main[b][t], M = q ? oth.filter((c) => main[c][t]) : []; let fo = null, ln = null; if (q && M.length >= 3) { const m = med(M.map((c) => mu(main[c][t][0], main[c][t][1], k))); fo = 1 - Phi((q[0] - m) / sd(m, k)); ln = med(M.map((c) => main[c][t][0])); }
        for (const s of [0, 1]) { const pr = q ? q[2 + s] : 0, ev = fo == null ? -1 : (s ? 1 - fo : fo) * pr - 1, c = cur[s];
          if (c && !(q && q[0] === c.L && pr >= c.pr - 0.03)) { c.life = t - c.t; cur[s] = null; }   // the price we would have taken is gone
          if (!cur[s] && ev >= 0.05 && pr >= 1.4 && pr <= 4 && t < 590) { cur[s] = { ps, b, s, t, L: q[0], pr: Number(pr.toFixed(3)), ev: Number(ev.toFixed(3)), gap: Number(((ln - q[0]) * (s ? -1 : 1)).toFixed(1)), n: M.length, stale: q[4], ev3: null, life: N - t }; eps.push(cur[s]); }
          if (cur[s] && t - cur[s].t === 3) cur[s].ev3 = Number(ev.toFixed(3)); } } } }
  fs.writeFileSync(file, JSON.stringify({ id: f[0], tip: f[1], eps })); n++; console.log(etDay(f[1]), f[3], '-', f[4], eps.length, 'episodes');
}
console.log(`gap games ${n}, left ${left}`); fs.writeFileSync('/tmp/left', String(left));
