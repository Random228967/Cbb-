// CBB Deep Edge auto-runner (GitHub Actions).
// Runs the exact engine inside index.html with no browser, then merges results into ledger.json.
// Modes: scan (price slate + Gemini news check + log shadow picks), snapshot (closing lines), grade (final scores).
import fs from 'node:fs';

const env = process.env;
const SCHEDULE_MODES = { '17 12 * * *': 'grade', '23 15 * * *': 'scan', '0 13 * * *': 'grade', '30 16 * * *': 'scan' };
const MODE = env.MODE_INPUT || SCHEDULE_MODES[env.SCHEDULE] || (env.SCHEDULE ? 'snapshot' : 'scan');
const REPO = env.GITHUB_REPOSITORY, TOKEN = env.GITHUB_TOKEN, BRANCH = env.GITHUB_REF_NAME || 'main';
const RESERVE = Number(env.CREDIT_RESERVE || 100);
const APP = env.APP_PATH || 'index.html';
const done = (msg) => { console.log(msg); process.exit(0); };
const fail = (msg) => { console.error('ERROR: ' + msg); process.exit(1); };   // red X in GitHub Actions
if (!env.ODDS_API_KEY) fail('ODDS_API_KEY secret is missing or empty: add it under Settings > Secrets and variables > Actions.');
if (!env.EXA_API_KEY) console.log('Note: EXA_API_KEY secret is empty, so the news check uses Gemini search (less reliable).');
if (!env.GEMINI_API_KEY) console.log('Note: GEMINI_API_KEY secret is empty, so scans run math-only (no news check).');

// ---------- minimal browser stand-ins so the app's script can run in Node ----------
const store = new Map();
globalThis.window = globalThis;
globalThis.localStorage = { getItem: (k) => (store.has(k) ? store.get(k) : null), setItem: (k, v) => store.set(k, String(v)), removeItem: (k) => store.delete(k) };
const stubEl = () => ({ textContent: '', innerHTML: '', value: '', disabled: false, type: '', style: {}, classList: { add() {}, remove() {}, toggle() {}, contains: () => false },
  addEventListener() {}, setAttribute() {}, getAttribute: () => null, focus() {}, click() {} });
const els = new Map();
globalThis.document = { documentElement: { outerHTML: '<html></html>' }, getElementById: (id) => { if (!els.has(id)) els.set(id, stubEl()); return els.get(id); },
  querySelectorAll: () => [], addEventListener() {}, activeElement: null, createElement: stubEl, body: { appendChild() {}, removeChild() {} } };
if (!globalThis.navigator) Object.defineProperty(globalThis, 'navigator', { value: {}, configurable: true });
const realFetch = globalThis.fetch;
globalThis.fetch = (url, opts = {}) => { const { cache, ...rest } = opts; return realFetch(url, rest); };

// ---------- GitHub contents API ----------
const ghHeaders = { Authorization: `Bearer ${TOKEN}`, Accept: 'application/vnd.github+json', 'Content-Type': 'application/json' };
const ghUrl = (p) => `https://api.github.com/repos/${REPO}/contents/${p}`;
async function readLedger() {
  const r = await realFetch(`${ghUrl('ledger.json')}?ref=${encodeURIComponent(BRANCH)}`, { headers: ghHeaders });
  if (r.status === 404) return { sha: null, data: { picks: [] } };
  if (!r.ok) throw new Error(`GitHub GET ledger.json HTTP ${r.status}`);
  const j = await r.json();
  let raw = j.content ? Buffer.from(j.content, 'base64').toString('utf8') : '';
  if (!raw && j.download_url) raw = await (await realFetch(j.download_url, { headers: ghHeaders })).text();
  const data = raw ? JSON.parse(raw) : {};
  return { sha: j.sha, data: Array.isArray(data) ? { picks: data } : data };
}
function mergePick(a, b) {
  if (!a) return b; if (!b) return a;
  var newer = String(a.updated_at) >= String(b.updated_at) ? a : b;
  if (newer.deleted) return newer;
  var aS = a.status !== 'OPEN', bS = b.status !== 'OPEN';
  if (aS !== bS) return aS ? a : b;
  if (aS || !a.is_shadow) return newer;
  // both open shadow picks: keep the first price seen, plus the freshest closing snapshot and any AI review
  var first = String(a.logged_at || a.updated_at) <= String(b.logged_at || b.updated_at) ? a : b, other = first === a ? b : a;
  var out = Object.assign({}, first);
  if (other.close_ts && String(other.close_ts) > String(out.close_ts || '')) ['close_fair', 'close_sharp', 'close_ev', 'clv_pct', 'close_odds', 'close_line', 'close_ts'].forEach(function (k) { out[k] = other[k]; });
  if (other.ai_reviewed && !out.ai_reviewed) { out.ai_reviewed = true; out.ai_grounded = other.ai_grounded; out.thesis = other.thesis; }
  out.updated_at = newer.updated_at;
  return out;
}
// One row per bet (event + market + outcome). A shadow row and a real row for the same bet collapse into one; real wins.
function betKey(p) { return String(p.event_id || '') + '|' + String(p.market || '') + '|' + String(p.outcome_name || '').toLowerCase().replace(/[^a-z0-9]/g, ''); }
function dedupeLedger(arr) {
  var byKey = {}, out = [];
  (arr || []).forEach(function (p) {
    if (!p || !p.pick_id) return;
    var k = betKey(p);
    if (!byKey[k]) { byKey[k] = p; out.push(p); return; }
    var cur = byKey[k], keep = !cur.is_shadow ? cur : p, other = keep === cur ? p : cur;
    if (keep.close_fair == null && other.close_fair != null) { keep.close_fair = other.close_fair; keep.close_ev = other.close_ev; keep.clv_pct = other.clv_pct; keep.closed_at = other.closed_at; }
    if (keep !== cur) out[out.indexOf(cur)] = keep;
    byKey[k] = keep;
  });
  return out;
}
function mergeLedgers(local, remote) {
  var map = {};
  (remote || []).forEach(function (p) { if (p && p.pick_id) map[p.pick_id] = p; });
  (local || []).forEach(function (p) { if (p && p.pick_id) map[p.pick_id] = mergePick(p, map[p.pick_id]); });
  return dedupeLedger(Object.keys(map).map(function (k) { return map[k]; }));
}

// ---------- run ----------
const html = fs.readFileSync(APP, 'utf8');
const script = (html.match(/<script>([\s\S]*?)<\/script>/) || [])[1];
if (!script) fail(`Could not find the app script in ${APP}.`);
new Function(script)();
const H = globalThis.CBB_HEADLESS;
if (!H) fail(`${APP} is older than v8.4.0 and has no headless engine. Install v8.4.0 or later.`);

const sports = await realFetch(`https://api.the-odds-api.com/v4/sports/?apiKey=${encodeURIComponent(env.ODDS_API_KEY)}`); // free call
if (!sports.ok) fail(`Odds API key check failed: HTTP ${sports.status}`);
const remaining = Number(sports.headers.get('x-requests-remaining'));
const need = MODE === 'snapshot' ? RESERVE : Math.round(RESERVE / 2);
console.log(`Engine ${H.version} | mode ${MODE} | Odds API credits left ${remaining} (this mode needs > ${need})`);

const before = await readLedger();
H.init({ settings: before.data.settings, ratings: before.data.ratings, picks: before.data.picks || [], ground: before.data.ground_stats,
  keys: { oddsApiKey: env.ODDS_API_KEY, geminiApiKey: env.GEMINI_API_KEY || '', exaApiKey: env.EXA_API_KEY || '' } });

let ran = false;
if (Number.isFinite(remaining) && remaining <= need) console.log(`Skipping ${MODE}: keeping credits in reserve for your manual scans.`);
else if (MODE === 'scan') { await H.scan(!!env.GEMINI_API_KEY); ran = true; }
else if (MODE === 'snapshot') { ran = (await H.snapshot()) !== null; }
else if (MODE === 'grade') { await H.grade(); ran = true; }
const logs = H.logs();
logs.forEach((l) => console.log(l));

const auto = { last_mode: MODE, last_run: new Date().toISOString(), ran, credits_left_before: remaining, version: H.version, log: logs.slice(MODE === 'scan' ? -60 : -25) };
const lastScan = MODE === 'scan' && ran && H.lastScan ? H.lastScan() : null;
for (let attempt = 0; attempt < 4; attempt++) {
  const cur = attempt === 0 ? before : await readLedger();
  const picks = mergeLedgers(H.picks(), cur.data.picks || []);
  const payload = Object.assign({}, cur.data, { schema: 'cbb_ledger_v1', synced_at: new Date().toISOString(), picks, auto, ground_stats: H.ground ? H.ground() : cur.data.ground_stats });
  if (lastScan) payload.last_scan = lastScan;
  const body = { message: `Auto ${MODE}: ${picks.length} rows`, branch: BRANCH, content: Buffer.from(JSON.stringify(payload)).toString('base64') };
  if (cur.sha) body.sha = cur.sha;
  const r = await realFetch(ghUrl('ledger.json'), { method: 'PUT', headers: ghHeaders, body: JSON.stringify(body) });
  if (r.ok) done(`ledger.json updated (${picks.length} rows).`);
  if (r.status !== 409 && r.status !== 422) throw new Error(`GitHub PUT ledger.json HTTP ${r.status}: ${(await r.text()).slice(0, 200)}`);
  console.log('ledger.json changed during the run: merging again...');
}
throw new Error('Could not save ledger.json after 4 tries.');
