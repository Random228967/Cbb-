// RESEARCH ONLY (Dec 31 2026, IR1): NBA prop prices around the moment a player is ruled out on the official report. OddsPapi price history of settled games (no quota cost, no Odds API credits). Never bets, never alerts.
// Reads auto/inj_props_events.json (made by research/model_study/inj_props_events.py). Saves, per player and stat, every book's main two-sided line at set minutes before/after each report. -> odds-data papi_props/injmove/<date>_<id>.json.gz
import fs from 'node:fs'; import zlib from 'node:zlib'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const { ODDSPAPI_KEY: K, OUT = 'od' } = process.env, END = Date.now() + Number(process.env.MAX_MIN || 20) * 60e3, D = `${OUT}/papi_props`, G = `${D}/injmove`; fs.mkdirSync(G, { recursive: true });
const C = JSON.parse(fs.readFileSync(`${D}/catalog.json`)), EV = JSON.parse(fs.readFileSync(path.join(path.dirname(fileURLToPath(import.meta.url)), 'inj_props_events.json'))), OFF = [-120, -60, -30, -15, -5, -1, 0, 1, 2, 3, 5, 10, 15, 20, 30, 60];
const sl = (ms) => new Promise((r) => setTimeout(r, ms)); let last = 0;
const papi = async (p) => { for (let a = 0; a < 4; a++) { const w = last + 3300 - Date.now(); if (w > 0) await sl(w); last = Date.now(); try { const r = await fetch(`https://api.oddspapi.io/v4${p}&apiKey=${encodeURIComponent(K)}`, { signal: AbortSignal.timeout(120000) }); if (r.ok) return await r.json(); console.log('HTTP', r.status); if (r.status === 404) return null; } catch (e) { console.log(String(e.message).slice(0, 60)); } await sl(5000); } return undefined; };
const by = {}; for (const e of EV) (by[e.fx] ||= []).push(e); let n = 0, left = 0;
for (const [id, evs] of Object.entries(by)) {
  const day = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York' }).format(new Date(evs[0].tip)), file = `${G}/${day}_${id}.json.gz`; if (fs.existsSync(file)) continue; if (Date.now() > END) { left++; continue; }
  const tip = Date.parse(evs[0].tip), X = {}; let ok = true;   // X[player|stat][book][line] = [over events, under events], event = [time, price or 0]
  for (const bk of ['draftkings,fanduel,fanatics', 'betmgm,caesars,betrivers', 'pinnacle']) { const H = await papi(`/historical-odds?fixtureId=${id}&bookmakers=${bk}`); if (H === undefined) { ok = false; break; }
    for (const [b, x] of Object.entries(H?.bookmakers || {})) for (const [mid, m] of Object.entries(x.markets || {})) { const c = C.mk[mid]; if (!c) continue;
      for (const [s, oid] of [[0, c[2]], [1, c[3]]]) for (const [pid, L] of Object.entries(m.outcomes?.[oid]?.players || {})) { const e = L.map((q) => [Date.parse(q.createdAt), q.active && q.price > 1.01 ? q.price : 0]).filter((q) => q[0] <= tip).sort((a, z) => a[0] - z[0]); if (e.length) (((X[`${pid}|${c[0]}`] ||= {})[b] ||= {})[c[1]] ||= [null, null])[s] = e; } } }
  if (!ok) continue;
  const at = (e, t) => { if (!e || !e.length || e[0][0] > t) return 0; let a = 0, z = e.length - 1; while (a < z) { const m = (a + z + 1) >> 1; if (e[m][0] <= t) a = m; else z = m - 1; } return e[a][1]; };
  const main = (LS, t) => { let q = null; for (const [L, s] of Object.entries(LS)) { const o = at(s[0], t), u = at(s[1], t); if (!o || !u) continue; const d = Math.abs((1 / o) / (1 / o + 1 / u) - 0.5); if (!q || d < q[3]) q = [Number(L), o, u, d]; } return q && q.slice(0, 3); };
  const snap = (t) => Object.fromEntries(Object.entries(X).map(([ps, B]) => [ps, Object.fromEntries(Object.entries(B).map(([b, LS]) => [b, main(LS, t)]).filter((x) => x[1]))]).filter((x) => Object.keys(x[1]).length));
  // last two-sided price of each book in the 3 hours before tip: books often take props down minutes before the start
  const close = Object.fromEntries(Object.entries(X).map(([ps, B]) => [ps, Object.fromEntries(Object.entries(B).map(([b, LS]) => { for (let m = 1; m <= 60; m += 1) { const q = main(LS, tip - m * 60e3); if (q) return [b, [...q, m]]; } return [b, null]; }).filter((x) => x[1]))]));
  const T = [...new Set(evs.map((e) => e.t))];
  fs.writeFileSync(file, zlib.gzipSync(JSON.stringify({ id, tip: evs[0].tip, off: OFF, close, at: Object.fromEntries(T.map((t) => [t, OFF.map((m) => (Date.parse(t) + m * 60e3 <= tip - 60e3 ? snap(Date.parse(t) + m * 60e3) : null))])) }))); n++; console.log(day, id, Object.keys(X).length, 'props');
}
console.log(`injury-move games ${n}, left ${left}`); fs.writeFileSync('/tmp/left', String(left));
