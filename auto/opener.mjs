// CBB Deep Edge: opener strategy (shadow picks only). Free: uses ESPN's public scoreboard + odds feeds.
// Research (Nov 2026, 18,600 games): ratings fit to the market's own past CLOSING spreads flag DraftKings/ESPN BET
// openers that disagree with the market's view. The line moved toward those ratings in 58-68% of moved games.
// Each run:
//   1) update market ratings with finished games' closing spreads (day by day, predict-then-learn)
//   2) record the closing line and grade every open opener pick (CLV in the same units as the app)
//   3) log new opener picks for games today/tomorrow where |ratings - DraftKings line| >= EDGE_MIN
// Writes ledger.json (picks tagged engine "opener-v1", tier "Opener", src "espn") and market_ratings.json on main.
import fs from 'node:fs';

const env = process.env;
const REPO = env.GITHUB_REPOSITORY, TOKEN = env.GITHUB_TOKEN, BRANCH = env.GITHUB_REF_NAME || 'main';
const EDGE_MIN = Number(env.EDGE_MIN || 2);
// Live results to Dec 9, 2026: picks priced worse than -112 went 33-43 (-19% ROI) vs 64-60 (-1%) at -112 or better, matching the backtest (juiced prices weakest).
const MIN_PRICE = Number(env.MIN_PRICE || -112);
const ENGINE = 'opener-v1';
// "Core" subset (added Dec 7, 2026, tracked as a clean forward test): edge of 3+ pts on a spread under 20.
// Only picks whose game had not started when this rule existed get the flag, so the record is not hindsight.
const CORE_EDGE = 3, CORE_MAX_SPREAD = 20;
// Filtered version "sel2" (added Dec 10, 2026, forward test only): edge 3+ pts, spread 3-12 pts, price no worse than MIN_PRICE.
// Dec 1-10 results (220 picks) pointed here: 3-12 pt spreads went 59-42 vs 48-71 elsewhere. Found after the fact, so only picks logged from now on carry the flag.
const SEL2_EDGE = 3, SEL2_MIN = 3, SEL2_MAX = 12;
const isSel2 = (p) => Number(p.edge_pts) >= SEL2_EDGE && Math.abs(Number(p.line)) >= SEL2_MIN && Math.abs(Number(p.line)) <= SEL2_MAX && Number(p.open_odds) >= MIN_PRICE;
const isCore = (p) => Number(p.edge_pts) >= CORE_EDGE && Math.abs(Number(p.line)) < CORE_MAX_SPREAD;
const DRY = !!env.DRY_RUN;            // local testing: read/write files instead of GitHub
const UA = { 'User-Agent': 'Mozilla/5.0 (personal research)', Accept: 'application/json' };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const log = (...a) => console.log(...a);

// ---------- helpers ----------
async function getJson(url) {
  for (let i = 0; i < 3; i++) {
    try { const r = await fetch(url, { headers: UA }); if (r.ok) return await r.json(); if (r.status === 404) return null; } catch (e) {}
    await sleep(800 * (i + 1));
  }
  return null;
}
const amer = (x) => { if (x == null) return null; const s = String(x).trim().replace('+', '').toUpperCase(); if (s === 'EVEN' || s === 'EV') return 100; if (s === 'PK') return 0; const n = Number(s); return Number.isFinite(n) ? n : null; };
const imp = (o) => (o < 0 ? -o / (-o + 100) : 100 / (o + 100));
const dec = (o) => (o > 0 ? 1 + o / 100 : 1 + 100 / Math.abs(o));
const noVig = (a, b) => { const pa = imp(a), pb = imp(b); return pa / (pa + pb); };
const etDay = (d = new Date()) => new Date(d.toLocaleString('en-US', { timeZone: 'America/New_York' }));
const ymd = (d) => `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}`;
const addDays = (s, n) => { const d = new Date(`${s.slice(0, 4)}-${s.slice(4, 6)}-${s.slice(6)}T12:00:00Z`); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10).replace(/-/g, ''); };
const seasonOf = (s) => (Number(s.slice(4, 6)) >= 8 ? Number(s.slice(0, 4)) : Number(s.slice(0, 4)) - 1);

const SB = (day) => `https://site.api.espn.com/apis/site/v2/sports/basketball/mens-college-basketball/scoreboard?dates=${day}&groups=50&limit=500`;
const ODDS = (id) => `https://sports.core.api.espn.com/v2/sports/basketball/leagues/mens-college-basketball/events/${id}/competitions/${id}/odds?limit=50`;

function gameInfo(ev) {
  const comp = ev.competitions?.[0] || {};
  const side = (s) => { const c = (comp.competitors || []).find((x) => x.homeAway === s) || {}; return { id: String(c.team?.id || ''), name: c.team?.displayName || '', score: Number(c.score) }; };
  return { id: String(ev.id), date: ev.date, neutral: !!comp.neutralSite, completed: !!ev.status?.type?.completed, state: ev.status?.type?.state, home: side('home'), away: side('away') };
}
// Prefer DraftKings, then ESPN BET. Returns home-side spread + both prices for open / close / current.
async function lines(id) {
  const j = await getJson(ODDS(id)); const items = (j && j.items) || [];
  const it = items.find((x) => /^draft\s*kings$/i.test(x.provider?.name || '')) || items.find((x) => x.provider?.name === 'ESPN BET') || items.find((x) => x.homeTeamOdds);
  if (!it) return null;
  const pick = (k) => {
    const h = it.homeTeamOdds?.[k], a = it.awayTeamOdds?.[k]; if (!h || !a) return null;
    const sp = amer(h.pointSpread?.american ?? h.pointSpread?.alternateDisplayValue);
    return { spread: sp, hp: amer(h.spread?.american), ap: amer(a.spread?.american) };
  };
  const cur = pick('current') || (Number.isFinite(Number(it.spread)) ? { spread: Number(it.spread), hp: amer(it.homeTeamOdds?.spreadOdds), ap: amer(it.awayTeamOdds?.spreadOdds) } : null);
  return { book: /^draft\s*kings$/i.test(it.provider?.name || '') ? 'DraftKings' : it.provider?.name, open: pick('open'), close: pick('close'), current: cur };
}

// ---------- GitHub contents (or local files when DRY_RUN) ----------
const gh = { Authorization: `Bearer ${TOKEN}`, Accept: 'application/vnd.github+json', 'Content-Type': 'application/json' };
async function readFile(path, fallback) {
  if (DRY) return { sha: null, data: fs.existsSync(path) ? JSON.parse(fs.readFileSync(path, 'utf8')) : fallback };
  const r = await fetch(`https://api.github.com/repos/${REPO}/contents/${path}?ref=${BRANCH}`, { headers: gh });
  if (r.status === 404) return { sha: null, data: fallback };
  if (!r.ok) throw new Error(`GET ${path} HTTP ${r.status}`);
  const j = await r.json();
  let raw = j.content ? Buffer.from(j.content, 'base64').toString('utf8') : '';
  if (!raw && j.download_url) raw = await (await fetch(j.download_url, { headers: gh })).text();
  return { sha: j.sha, data: raw ? JSON.parse(raw) : fallback };
}
async function writeFile(path, data, sha, msg) {
  if (DRY) { fs.writeFileSync(path, JSON.stringify(data)); return { ok: true }; }
  const body = { message: msg, branch: BRANCH, content: Buffer.from(JSON.stringify(data)).toString('base64') };
  if (sha) body.sha = sha;
  return fetch(`https://api.github.com/repos/${REPO}/contents/${path}`, { method: 'PUT', headers: gh, body: JSON.stringify(body) });
}

// ---------- 1) ratings update ----------
const ratingsFile = await readFile('market_ratings.json', null);
const M = ratingsFile.data;
if (!M || !M.ratings) { console.error('market_ratings.json missing'); process.exit(1); }
const R = (id) => (M.ratings[id] ?? -6.0);
const predict = (g) => R(g.home.id) - R(g.away.id) + (g.neutral ? 0 : M.hca);
const today = ymd(etDay());
let updatedDays = 0, learned = 0;
for (let day = addDays(M.through_day, 1); day < today && updatedDays < 30; day = addDays(day, 1)) {
  const sb = await getJson(SB(day)); if (!sb) break;
  const s = seasonOf(day);
  if (s !== M.season) { for (const k in M.ratings) M.ratings[k] *= M.carry; M.season = s; }
  const games = (sb.events || []).map(gameInfo).filter((g) => g.completed);
  const preds = games.map(predict);                       // predict the whole day before learning from it
  for (let i = 0; i < games.length; i++) {
    const L = await lines(games[i].id); await sleep(80);
    const close = L?.close?.spread ?? L?.current?.spread;
    if (close == null) continue;
    const e = -close - preds[i], h = games[i].home.id, a = games[i].away.id;
    M.ratings[h] = R(h) + M.lr * e; M.ratings[a] = R(a) - M.lr * e;
    if (!games[i].neutral) M.hca += 0.002 * e;
    learned++;
  }
  M.through_day = day; updatedDays++;
}
log(`ratings: +${updatedDays} day(s), ${learned} games learned, through ${M.through_day}, hca ${M.hca.toFixed(2)}`);

// ---------- 2) close + grade open opener picks ----------
const ledgerFile = await readFile('ledger.json', { picks: [] });
const picks = Array.isArray(ledgerFile.data) ? ledgerFile.data : (ledgerFile.data.picks || []);
const mine = picks.filter((p) => p.engine === ENGINE && p.status === 'OPEN' && !p.deleted);
const now = Date.now(), touched = new Map();
let closed = 0, graded = 0;
for (const p of mine) {
  if (new Date(p.commence_time).getTime() > now) continue;      // not started: keep the opener price
  const day = ymd(etDay(new Date(p.commence_time)));
  const sb = await getJson(SB(day)); const ev = (sb?.events || []).find((e) => String(e.id) === String(p.event_id));
  if (!ev) continue;
  const g = gameInfo(ev), isHome = p.side === 'home'; let changed = false;
  const L = await lines(g.id); await sleep(80);
  const c = L?.close || L?.current;
  if (c && c.spread != null && !p.close_ts) {
    const sideLine = isHome ? c.spread : -c.spread, sideP = isHome ? c.hp : c.ap, othP = isHome ? c.ap : c.hp;
    let pf = (sideP != null && othP != null) ? noVig(sideP, othP) : 0.5;
    pf += 0.032 * (Number(p.line) - sideLine);                   // value of the opener number vs the close
    pf = Math.min(0.97, Math.max(0.03, pf));
    Object.assign(p, { close_line: sideLine, close_odds: sideP, close_fair: pf, close_sharp: false, clv_pct: (pf - imp(p.open_odds)) * 100,
      close_ev: (pf * dec(p.open_odds) - 1) * 100, close_ts: new Date().toISOString() });
    closed++; changed = true;
  }
  if (g.completed && Number.isFinite(g.home.score) && Number.isFinite(g.away.score)) {
    const margin = isHome ? g.home.score - g.away.score : g.away.score - g.home.score;
    const cov = margin + Number(p.line);
    p.status = cov > 0 ? 'WIN' : cov < 0 ? 'LOSS' : 'PUSH';
    p.score = `${g.away.name} ${g.away.score} @ ${g.home.name} ${g.home.score}`;
    graded++; changed = true;
  } else if (now - new Date(p.commence_time).getTime() > 3 * 86400e3) { p.status = 'VOID'; p.score = 'no final score after 3 days (postponed/cancelled)'; changed = true; }
  if (changed) { p.updated_at = new Date().toISOString(); touched.set(p.pick_id, p); }   // only write when something changed
}
// tag not-yet-started picks with the core flag (never retroactively on started games)
let tagged = 0;
for (const p of picks) {
  if (p.engine !== ENGINE || p.deleted || p.status !== 'OPEN' || (p.core !== undefined && p.sel2 !== undefined)) continue;
  if (new Date(p.commence_time).getTime() <= now) continue;
  if (p.core === undefined) p.core = isCore(p); if (p.sel2 === undefined) p.sel2 = isSel2(p); p.updated_at = new Date().toISOString(); touched.set(p.pick_id, p); tagged++;
}
log(`opener picks: ${closed} closing lines recorded, ${graded} graded, ${tagged} tagged core/non-core`);

// ---------- 3) log new opener picks ----------
const have = new Set(picks.filter((p) => p.engine === ENGINE).map((p) => String(p.event_id)));
const fresh = [];
for (const day of [today, addDays(today, 1)]) {
  const sb = await getJson(SB(day)); if (!sb) continue;
  for (const g of (sb.events || []).map(gameInfo)) {
    if (g.state !== 'pre' || have.has(g.id)) continue;
    if (M.ratings[g.home.id] == null || M.ratings[g.away.id] == null) continue;   // only teams the ratings know
    const L = await lines(g.id); await sleep(80);
    const cur = L?.current; if (!cur || cur.spread == null || cur.hp == null || cur.ap == null) continue;
    const pred = predict(g), edge = pred - (-cur.spread);       // >0: ratings like home vs this number
    if (Math.abs(edge) < EDGE_MIN) continue;
    const home = edge > 0, team = home ? g.home : g.away, line = home ? cur.spread : -cur.spread, price = home ? cur.hp : cur.ap;
    if (price < MIN_PRICE) continue;                                  // skip juiced prices (see MIN_PRICE note)
    const p_fair = noVig(price, home ? cur.ap : cur.hp);
    const ts = new Date().toISOString();
    fresh.push({
      pick_id: `espn_${g.id}__spreads__${home ? 'home' : 'away'}__O`, event_id: g.id, src: 'espn', engine: ENGINE, side: home ? 'home' : 'away',
      date: ymd(etDay(new Date(g.date))).replace(/(\d{4})(\d{2})(\d{2})/, '$1-$2-$3'), logged_at: ts, updated_at: ts, commence_time: g.date,
      matchup: `${g.away.name} @ ${g.home.name}`, home_team: g.home.name, away_team: g.away.name, neutral: g.neutral,
      market: 'spreads', outcome_name: team.name, line, selection: `${team.name} ${line > 0 ? '+' : ''}${line}`,
      book: (L.book || 'DraftKings').toLowerCase().replace(/\s+/g, ''), open_odds: price, open_dk_odds: price, open_imp: imp(price), p_fair,
      p_model: null, p_base: null, p_final: null, model_prob: null, ev: null, final_edge: Number(Math.abs(edge).toFixed(2)),
      edge_pts: Number(Math.abs(edge).toFixed(2)), mkt_margin: Number(pred.toFixed(2)), tier: 'Opener', is_shadow: true, core: Math.abs(edge) >= CORE_EDGE && Math.abs(line) < CORE_MAX_SPREAD, sel2: Math.abs(edge) >= SEL2_EDGE && Math.abs(line) >= SEL2_MIN && Math.abs(line) <= SEL2_MAX && price >= MIN_PRICE, stake: 0, status: 'OPEN', pnl: 0, score: '',
      thesis: `Market ratings make ${team.name} about ${Math.abs(edge).toFixed(1)} pts better than this ${L.book || 'DraftKings'} number.`,
      close_fair: null, close_ev: null, clv_pct: null, close_odds: null, close_line: null, close_ts: null
    });
    have.add(g.id);
  }
}
log(`new opener picks: ${fresh.length}${fresh.length ? ' -> ' + fresh.map((p) => `${p.selection} (${p.edge_pts})`).join(', ') : ''}`);

// ---------- save (merge with whatever is on main now) ----------
for (let attempt = 0; attempt < 4; attempt++) {
  const cur = attempt === 0 ? ledgerFile : await readFile('ledger.json', { picks: [] });
  const base = Array.isArray(cur.data) ? { picks: cur.data } : cur.data;
  const map = new Map((base.picks || []).map((p) => [p.pick_id, p]));
  for (const [id, p] of touched) map.set(id, p);
  for (const p of fresh) if (!map.has(p.pick_id)) map.set(p.pick_id, p);
  const out = Object.assign({}, base, { picks: [...map.values()], opener_auto: { last_run: new Date().toISOString(), closed, graded, logged: fresh.length, ratings_through: M.through_day } });
  const r = await writeFile('ledger.json', out, cur.sha, `Opener run: +${fresh.length} picks, ${graded} graded`);
  if (r.ok) break;
  if (r.status !== 409 && r.status !== 422) throw new Error(`PUT ledger.json HTTP ${r.status}`);
  log('ledger changed during the run, merging again');
}
M.updated_at = new Date().toISOString();
const w = await writeFile('market_ratings.json', M, ratingsFile.sha, `Market ratings through ${M.through_day}`);
if (!w.ok) throw new Error(`PUT market_ratings.json HTTP ${w.status}`);
log('saved');
