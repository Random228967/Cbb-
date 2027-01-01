// RESEARCH ONLY (Jan 1 2027): every DraftKings player prop ESPN's free public feed keeps (first and last price) plus the box score -> odds-data papi_props/espn/<sport>_<month>.jsonl.gz. No key, no credits, no bets, no alerts.
import fs from 'node:fs'; import { gzipSync, gunzipSync } from 'node:zlib';
const SP = { nhl: ['hockey', 'nhl', ''], nba: ['basketball', 'nba', ''], nfl: ['football', 'nfl', ''], ncaab: ['basketball', 'mens-college-basketball', '&groups=50'], cfb: ['football', 'college-football', '&groups=80'] };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms)), END = Date.now() + +(process.env.MAX_MIN || 50) * 6e4; let bad = 0;
const J = async (u) => { for (let a = 0; a < 4; a++) { try { const r = await fetch(u, { headers: { 'user-agent': 'Mozilla/5.0 (Deep Edge research)', accept: 'application/json' }, signal: AbortSignal.timeout(25000) }); if (r.status === 404) return null; if (r.ok) return await r.json(); if ((r.status === 429 || r.status === 403) && ++bad > 20) throw new Error('stop'); } catch (e) { if (e.message === 'stop') throw e; } await sleep(2000 * (a + 1)); } return null; };
const pool = async (L, f) => { const q = [...L]; await Promise.all([0, 1, 2, 3].map(async () => { while (q.length && Date.now() < END) { await f(q.shift()); await sleep(100); } })); };
let T; const D = process.env.OUT || 'od/papi_props/espn'; fs.mkdirSync(D, { recursive: true }); 
for (const s of (process.env.SPORTS || 'nhl,nba,nfl,ncaab,cfb').split(',')) {
  const [a, b, g] = SP[s], days = []; for (let t = Date.parse(process.env.FROM); t <= Date.parse(process.env.TO); t += 864e5) days.push(new Date(t).toISOString().slice(0, 10).replace(/-/g, ''));
  const F = {}, file = (d) => `${D}/${s}_${d.slice(0, 6)}.jsonl.gz`, load = (d) => F[file(d)] ??= fs.existsSync(file(d)) ? new Map(gunzipSync(fs.readFileSync(file(d))).toString().split('\n').filter(Boolean).map((l) => [JSON.parse(l).id, l])) : new Map();
  const tf = `${D}/types_${s}.json`; T = fs.existsSync(tf) ? JSON.parse(fs.readFileSync(tf, 'utf8')) : {}; const E = []; await pool(days, async (d) => { const j = await J(`https://site.api.espn.com/apis/site/v2/sports/${a}/${b}/scoreboard?dates=${d}&limit=500${g}`); for (const e of j?.events || []) if (e.status?.type?.completed && !load(d).has(e.id)) E.push([d, e]); });
  let n = 0, rows = 0; console.log('RES', s, 'games', E.length);
  await pool(E, async ([d, e]) => {
    const p = await J(`https://sports.core.api.espn.com/v2/sports/${a}/leagues/${b}/events/${e.id}/competitions/${e.id}/odds/100/propBets?limit=1000`); let it = p?.items || [];
    for (let k = 2; k <= (p?.pageCount || 1); k++) it = it.concat((await J(`https://sports.core.api.espn.com/v2/sports/${a}/leagues/${b}/events/${e.id}/competitions/${e.id}/odds/100/propBets?limit=1000&page=${k}`))?.items || []);
    if (!it.length && (s === 'ncaab' || s === 'cfb')) return;
    const P = it.map((x) => { T[x.type?.id] = x.type?.name; const o = x.odds || {}; return [x.type?.id, (x.athlete?.$ref || '').match(/athletes\/(\d+)/)?.[1] || (x.team?.$ref || '').match(/teams\/(\d+)/)?.[1] || '', o.total?.open ?? null, o.american?.open ?? null, o.total?.value ?? null, o.american?.value ?? null, x.lastUpdated || '', x.current?.over ? 'o' : x.current?.under ? 'u' : '']; });
    const z = await J(`https://site.api.espn.com/apis/site/v2/sports/${a}/${b}/summary?event=${e.id}`);
    const box = (z?.boxscore?.players || []).map((t) => [t.team?.abbreviation, t.team?.id, (t.statistics || []).map((c) => [c.name || c.type || '', c.keys || c.labels || c.names, (c.athletes || []).map((q) => [q.athlete?.id, q.athlete?.displayName, q.athlete?.position?.abbreviation || '', q.starter ? 1 : 0, q.didNotPlay ? 1 : 0, q.stats])])]);
    const c = e.competitions[0].competitors.map((x) => [x.homeAway, x.team.abbreviation, x.team.id, x.score, (x.linescores || []).map((v) => v.value)]);
    load(d).set(e.id, JSON.stringify({ id: e.id, d, start: e.date, st: e.season?.type, c, P, box })); rows += P.length; n++; if (n % 200 === 0) console.log('RES', s, n, rows);
  });
  for (const [f, m] of Object.entries(F)) if (m.size) fs.writeFileSync(f, gzipSync([...m.values()].join('\n') + '\n')); fs.writeFileSync(tf, JSON.stringify(T)); console.log('RES', s, 'saved', n, 'rows', rows, 'refusals', bad);
}
