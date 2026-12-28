// STARTER (user yes, Dec 28 2026): starts the other jobs at the times already written in their own files, because GitHub's timers run late or not at all.
// It only starts jobs. It changes no rule, stake, hour or credit cap, sends no alerts, reads no locked file and NEVER places a bet.
// GitHub's timers stay on as the backup: a timer run skips itself while this job's heartbeat (odds-data branch, status/starter.json) is fresh (.github/actions/unlock), so nothing runs twice.
// To turn it off: disable "Starter" on GitHub's Actions page. The timers then take over by themselves after about 30 minutes.
import fs from 'node:fs'; import { execFileSync } from 'node:child_process';
const env = process.env, MIN = 60e3, R = env.GITHUB_REPOSITORY, SPACE = 20, FRESH = 30, DIR = '.github/workflows/';
const field = (f, lo, hi) => { const s = new Set(); for (const p of f.split(',')) { const [r, st] = p.split('/'), [a, b] = r === '*' ? [lo, hi] : r.includes('-') ? r.split('-').map(Number) : [+r, st ? hi : +r]; for (let i = a; i <= b; i += +(st || 1)) s.add(i); } return s; };
export function parse(cron) { const [m, h, d, mo, w] = cron.trim().split(/\s+/); const D = field(d, 1, 31), W = new Set([...field(w, 0, 7)].map((x) => x % 7)); return { m: field(m, 0, 59), h: field(h, 0, 23), mo: field(mo, 1, 12), day: (t) => (d === '*' ? W.has(t.getUTCDay()) : w === '*' ? D.has(t.getUTCDate()) : D.has(t.getUTCDate()) || W.has(t.getUTCDay())), daily: field(m, 0, 59).size * field(h, 0, 23).size === 1 }; }
export function lastSlot(c, now, back) { for (let t = Math.floor(now / MIN) * MIN, i = 0; i <= back; i++, t -= MIN) { const x = new Date(t); if (c.m.has(x.getUTCMinutes()) && c.h.has(x.getUTCHours()) && c.mo.has(x.getUTCMonth() + 1) && c.day(x)) return t; } return null; }
// jobs = {file: [cron]}, mem = {"file|cron": {slot, start}} -> starts to make now, at most one per job (the rarest time wins: a once-a-day scan beats a half-hourly check)
export function due(jobs, mem, now) {
  const out = []; for (const [file, crons] of Object.entries(jobs)) {
    const L = []; for (const cron of crons) { const c = parse(cron), k = `${file}|${cron}`, slot = lastSlot(c, now, c.daily ? 120 : 28); if (slot == null || (mem[k] && mem[k].slot >= slot)) continue; if (!c.daily && mem[k]?.start && slot - mem[k].start < SPACE * MIN) { mem[k].slot = slot; continue; } L.push({ file, cron, k, slot, n: c.m.size * c.h.size }); }
    if (L.length) { L.sort((a, b) => a.n - b.n || b.slot - a.slot); out.push({ ...L[0], also: L.slice(1) }); }
  } return out;
}
export function readJobs(dir = DIR) { const o = {}; for (const f of fs.readdirSync(dir)) { if (!f.endsWith('.yml') || f === 'starter.yml') continue; const c = [...fs.readFileSync(dir + f, 'utf8').matchAll(/^\s*- cron: '([^']+)'/gm)].map((m) => m[1]); if (c.length) o[f] = c; } return o; }
// Used by a job GitHub's own timer started: true = the starter is alive and already looks after this job
export const covered = (hb, file, now) => !!hb && now - new Date(hb.at || 0) < FRESH * MIN && !(hb.bad || []).includes(file) && !!(hb.jobs || []).includes(file);

const api = async (p, o = {}) => { const r = await fetch('https://api.github.com/repos/' + R + p, { ...o, headers: { Authorization: 'Bearer ' + env.GITHUB_TOKEN, Accept: 'application/vnd.github+json', 'User-Agent': 'starter' }, signal: AbortSignal.timeout(20000) }); if (!r.ok) throw Object.assign(new Error(`HTTP ${r.status} ${p.slice(0, 60)}`), { status: r.status }); return r.status === 204 ? null : r.json().catch(() => null); };
const HB = '/contents/status/starter.json', sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function readHb() { try { const j = await api(HB + '?ref=odds-data'); return { sha: j.sha, d: JSON.parse(Buffer.from(j.content, 'base64').toString()) }; } catch (e) { if (e.status === 404) return { d: null }; throw e; } }
async function saveHb(d) { for (let i = 0; i < 4; i++) { try { const { sha } = await readHb(); await api(HB, { method: 'PUT', body: JSON.stringify({ message: 'starter heartbeat', branch: 'odds-data', content: Buffer.from(JSON.stringify(d)).toString('base64'), ...(sha ? { sha } : {}) }) }); return true; } catch (e) { if (i === 3) { console.log('heartbeat not saved:', e.message); return false; } await sleep(1500 * (i + 1)); } } }
async function main(minutes, dry) {
  const end = Date.now() + minutes * MIN, H = (await readHb()).d || {}, mem = H.mem || {}, fails = {}; let jobs = {}, active = new Set(), read = 0, beat = 0;
  for (;;) {
    const now = Date.now(); let ok = true;
    try {
      if (now - read > 20 * MIN) { if (read) try { execFileSync('git', ['fetch', '-q', '--depth=1', 'origin', 'main']); execFileSync('git', ['reset', '-q', '--hard', 'origin/main']); } catch (e) { console.log('refresh failed, using the last copy'); } const w = (await api('/actions/workflows?per_page=100')).workflows; active = new Set(w.filter((x) => x.state === 'active').map((x) => x.path.split('/').pop())); jobs = Object.fromEntries(Object.entries(readJobs()).filter(([f]) => active.has(f))); read = now; if (!H.mem) for (const [f, C] of Object.entries(jobs)) for (const c of C) mem[`${f}|${c}`] = mem[`${f}|${c}`] || { slot: now - 2 * MIN }; }
      for (const x of due(jobs, mem, now)) {
        try {
          const runs = (await api(`/actions/workflows/${x.file}/runs?per_page=15`)).workflow_runs; if (runs.some((r) => ['queued', 'pending', 'waiting', 'requested'].includes(r.status))) continue;   // one is already waiting its turn; look again next minute
          if (!dry) await api(`/actions/workflows/${x.file}/dispatches`, { method: 'POST', body: JSON.stringify({ ref: 'main', inputs: { sched: x.cron } }) });
          console.log(new Date(now).toISOString().slice(11, 16), dry ? 'would start' : 'started', x.file, `(${x.cron})`); mem[x.k] = { slot: x.slot, start: now }; for (const y of x.also) mem[y.k] = { ...mem[y.k], slot: y.slot }; delete fails[x.file]; beat = 0;
        } catch (e) { fails[x.file] = (fails[x.file] || 0) + 1; console.log('could not start', x.file, e.message); }
        await sleep(400);
      }
    } catch (e) { ok = false; console.log('pass failed:', e.message); }
    if (ok && !dry && Date.now() - beat > 8 * MIN) { if (await saveHb({ at: new Date().toISOString(), run: env.GITHUB_RUN_ID || null, jobs: Object.keys(jobs), bad: Object.keys(fails).filter((f) => fails[f] >= 2), mem })) beat = Date.now(); }
    if (Date.now() + MIN >= end) break; await sleep(MIN - (Date.now() % MIN) + 500);
  }
}
if (!env.TEST && /starter\.mjs$/.test(process.argv[1] || '')) {
  if (process.argv[2] === 'covered') { let c = false; try { const j = await (await fetch(`https://raw.githubusercontent.com/${R}/odds-data/status/starter.json?x=${Date.now()}`, { signal: AbortSignal.timeout(15000) })).json(); c = covered(j, String(env.GITHUB_WORKFLOW_REF || '').split('@')[0].split('/').pop(), Date.now()); } catch (e) { /* cannot tell: run the job */ } console.log(c ? 'yes' : 'no'); }
  else await main(Number(process.argv[2]) || 1, process.argv[3] === 'dry');
}
