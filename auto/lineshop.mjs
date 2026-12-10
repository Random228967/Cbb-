// CBB Deep Edge: line-shopping strategy (shadow picks only). Free: SportsbookReview's public odds board.
// Research (Dec 2026, ESPN multi-book closes 2019-2024): a book whose spread/total was >= 1.5 pts better than the
// median of the OTHER books (price >= -115) covered 55-57% in screen + holdout seasons. Pre-registered re-test on
// SBR 2024-26 lives in research/PREREG_lineshop.md. This job forward-tests it with simultaneous snapshots.
// Each run:
//   1) grade OPEN shop picks whose games are final (and record the closing median of all books = CLV check)
//   2) snapshot every book's current spread + total for games today/tomorrow that have not started
//   3) log a pick for any game-side where some book is >= GAP_MIN better than the leave-one-out median
// Picks: engine "shop-v1", tier "Shop", src "sbr", is_shadow true. `dk` holds DraftKings' own qualifying number.
import fs from 'node:fs';

const env = process.env;
const REPO = env.GITHUB_REPOSITORY, TOKEN = env.GITHUB_TOKEN, BRANCH = env.GITHUB_REF_NAME || 'main';
const GAP_MIN = Number(env.GAP_MIN || 1.5), MIN_PRICE = -115, MIN_OTHERS = 3;
const ENGINE = 'shop-v1';
const DRY = !!env.DRY_RUN;
const UA = { 'user-agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36', accept: 'text/html' };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const log = (...a) => console.log(...a);
const imp = (o) => (o < 0 ? -o / (-o + 100) : 100 / (o + 100));
const etDay = (d = new Date()) => new Date(d.toLocaleString('en-US', { timeZone: 'America/New_York' }));
const ymd = (d) => `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}`;
const addDays = (s, n) => { const d = new Date(`${s.slice(0, 4)}-${s.slice(4, 6)}-${s.slice(6)}T12:00:00Z`); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10).replace(/-/g, ''); };
const iso = (d) => `${d.slice(0, 4)}-${d.slice(4, 6)}-${d.slice(6, 8)}`;
const median = (a) => { const s = [...a].sort((x, y) => x - y), n = s.length; return n % 2 ? s[(n - 1) / 2] : (s[n / 2 - 1] + s[n / 2]) / 2; };
const BOOKNAME = { draftkings: 'DraftKings', fanduel: 'FanDuel', betmgm: 'BetMGM', caesars: 'Caesars', bet365: 'bet365', fanatics: 'Fanatics', bet_rivers_co: 'BetRivers', bet_rivers_ny: 'BetRivers', espnbet: 'ESPN BET', pointsbet: 'PointsBet' };
const bname = (b) => BOOKNAME[b] || b;

// ---------- SBR board ----------
const cache = new Map();
async function board(day, kind) {
  const key = day + kind; if (cache.has(key)) return cache.get(key);
  const u = kind === 's' ? `https://www.sportsbookreview.com/betting-odds/ncaa-basketball/?date=${iso(day)}`
    : `https://www.sportsbookreview.com/betting-odds/ncaa-basketball/totals/full-game/?date=${iso(day)}`;
  let rows = null;
  for (let a = 0; a < 3 && rows == null; a++) {
    try {
      const r = await fetch(u, { headers: UA });
      if (r.ok) {
        const m = (await r.text()).match(/<script id="__NEXT_DATA__" type="application\/json">(.*?)<\/script>/s);
        rows = m ? (JSON.parse(m[1]).props?.pageProps?.oddsTables || []).flatMap((t) => t?.oddsTableModel?.gameRows || []) : [];
      }
    } catch (e) { /* retry */ }
    if (rows == null) await sleep(2500 * (a + 1));
  }
  await sleep(900);
  cache.set(key, rows || []); return rows || [];
}
// Per game: {gid, start, status, home, away, hs, as, final, books:{book:{s:{line(home), hp, ap}, t:{line, op, up}}}}
async function games(day) {
  const out = new Map();
  for (const kind of ['s', 't']) {
    for (const g of await board(day, kind)) {
      const v = g.gameView || {}; if (!v.gameId) continue;
      const G = out.get(v.gameId) || { gid: v.gameId, start: v.startDate, status: v.gameStatusText || '', home: v.homeTeam?.fullName, away: v.awayTeam?.fullName,
        hs: Number(v.homeTeamScore), as: Number(v.awayTeamScore), books: {} };
      G.final = /final/i.test(G.status);
      for (const o of g.oddsViews || []) {
        const c = o?.currentLine; if (!o?.sportsbook || !c) continue;
        const B = G.books[o.sportsbook] ||= {};
        if (kind === 's' && Number.isFinite(c.homeSpread) && Number.isFinite(c.homeOdds) && Number.isFinite(c.awayOdds)) B.s = { line: c.homeSpread, hp: c.homeOdds, ap: c.awayOdds };
        if (kind === 't' && Number.isFinite(c.total) && Number.isFinite(c.overOdds) && Number.isFinite(c.underOdds)) B.t = { line: c.total, op: c.overOdds, up: c.underOdds };
      }
      out.set(v.gameId, G);
    }
  }
  return out;
}
const ok = (p) => Number.isFinite(p) && Math.abs(p) >= 100 && Math.abs(p) <= 1000;
// Candidate bets for one game + market. Spread side "home": gap = book line - median(others) (more points for home).
function candidates(G, mk) {
  const ent = Object.entries(G.books).map(([b, B]) => [b, B[mk]]).filter(([, x]) => x && ok(mk === 's' ? x.hp : x.op) && ok(mk === 's' ? x.ap : x.up));
  if (mk === 's') { if (ent.some(([, x]) => Math.abs(x.line) > 60)) return []; } else if (ent.some(([, x]) => x.line < 90 || x.line > 220)) return [];
  const res = [];
  for (const [b, x] of ent) {
    const others = ent.filter(([b2]) => b2 !== b).map(([, y]) => y.line);
    if (others.length < MIN_OTHERS) continue;
    const med = median(others), d = x.line - med;
    if (Math.abs(d) > (mk === 's' ? 6 : 10)) continue;              // data error, not a market
    const sides = mk === 's' ? [['home', d, x.hp, x.line], ['away', -d, x.ap, -x.line]] : [['over', -d, x.op, x.line], ['under', d, x.up, x.line]];
    for (const [side, gap, price, line] of sides) if (gap >= GAP_MIN && price >= MIN_PRICE) res.push({ book: b, side, gap, price, line, med: mk === 's' ? (side === 'home' ? med : -med) : med, n: ent.length });
  }
  return res;
}
const closeMedian = (G, mk, side) => {
  const v = Object.values(G.books).map((B) => B[mk]?.line).filter(Number.isFinite); if (v.length < 3) return null;
  const m = median(v); return mk === 's' ? (side === 'home' ? m : -m) : m;
};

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

// ---------- 1) grade ----------
const ledgerFile = await readFile('ledger.json', { picks: [] });
const picks = Array.isArray(ledgerFile.data) ? ledgerFile.data : (ledgerFile.data.picks || []);
const now = Date.now(), touched = new Map();
let graded = 0;
for (const p of picks.filter((x) => x.engine === ENGINE && x.status === 'OPEN' && !x.deleted)) {
  if (new Date(p.commence_time).getTime() > now - 2 * 3600e3) continue;   // give the game time to finish
  const G = (await games(p.sbr_day)).get(p.event_id);
  if (!G || !G.final || !Number.isFinite(G.hs) || !Number.isFinite(G.as)) {
    if (now - new Date(p.commence_time).getTime() > 3 * 86400e3) { p.status = 'VOID'; p.pnl = 0; p.score = 'no final score after 3 days (postponed/cancelled)'; p.updated_at = new Date().toISOString(); touched.set(p.pick_id, p); }
    continue;
  }
  const mk = p.market === 'spreads' ? 's' : 't';
  const res = (line) => mk === 's' ? (p.side === 'home' ? G.hs - G.as : G.as - G.hs) + line : (p.side === 'over' ? 1 : -1) * (G.hs + G.as - line);
  const r = res(Number(p.line));
  p.status = r > 0 ? 'WIN' : r < 0 ? 'LOSS' : 'PUSH';
  p.pnl = p.status === 'WIN' ? (p.open_odds > 0 ? p.open_odds / 100 : 100 / -p.open_odds) : p.status === 'LOSS' ? -1 : 0;
  if (p.dk) { const rd = res(Number(p.dk.line)); p.dk.status = rd > 0 ? 'WIN' : rd < 0 ? 'LOSS' : 'PUSH'; }
  const cm = closeMedian(G, mk, p.side);
  if (cm != null) { p.close_median = cm; p.clv_pts = mk === 's' ? Number(p.line) - cm : (p.side === 'over' ? cm - Number(p.line) : Number(p.line) - cm); }
  p.score = `${G.away} ${G.as} @ ${G.home} ${G.hs}`; p.updated_at = new Date().toISOString(); touched.set(p.pick_id, p); graded++;
}

// ---------- 2-3) snapshot + log ----------
const have = new Set(picks.filter((p) => p.engine === ENGINE).map((p) => p.pick_id));
const fresh = []; let scanned = 0;
const today = ymd(etDay());
for (const day of [today, addDays(today, 1)]) {
  for (const G of (await games(day)).values()) {
    if (!G.start || new Date(G.start).getTime() < now + 10 * 60e3 || G.final) continue;   // pre-game only
    scanned++;
    for (const mk of ['s', 't']) {
      const cands = candidates(G, mk);
      const bySide = {};
      for (const c of cands) { const b = bySide[c.side]; if (!b || c.gap > b.gap || (c.gap === b.gap && c.price > b.price)) bySide[c.side] = c; }
      for (const [side, c] of Object.entries(bySide)) {
        const pick_id = `sbr_${G.gid}__${mk === 's' ? 'spreads' : 'totals'}__${side}`;
        if (have.has(pick_id)) continue;
        const dkc = cands.find((x) => x.book === 'draftkings' && x.side === side);
        const team = side === 'home' ? G.home : side === 'away' ? G.away : null;
        const sel = mk === 's' ? `${team} ${c.line > 0 ? '+' : ''}${c.line}` : `${side === 'over' ? 'Over' : 'Under'} ${c.line}`;
        const ts = new Date().toISOString();
        fresh.push({
          pick_id, event_id: G.gid, sbr_day: day, src: 'sbr', engine: ENGINE, side, date: iso(ymd(etDay(new Date(G.start)))), logged_at: ts, updated_at: ts,
          commence_time: G.start, matchup: `${G.away} @ ${G.home}`, home_team: G.home, away_team: G.away,
          market: mk === 's' ? 'spreads' : 'totals', outcome_name: team || side, line: c.line, selection: sel, book: c.book, book_name: bname(c.book),
          open_odds: c.price, open_imp: imp(c.price), gap_pts: Number(c.gap.toFixed(2)), market_median: c.med, books_n: c.n,
          dk: dkc ? { line: dkc.line, price: dkc.price, gap: Number(dkc.gap.toFixed(2)) } : null,
          snapshot: Object.fromEntries(Object.entries(G.books).filter(([, B]) => B[mk]).map(([b, B]) => [b, mk === 's' ? [B.s.line, B.s.hp, B.s.ap] : [B.t.line, B.t.op, B.t.up]])),
          tier: 'Shop', is_shadow: true, stake: 0, status: 'OPEN', pnl: 0, score: '', close_median: null, clv_pts: null,
          thesis: `${bname(c.book)} has ${sel} (${c.price > 0 ? '+' : ''}${c.price}); the other ${c.n - 1} books' median is ${c.med > 0 && mk === 's' ? '+' : ''}${c.med}. ${c.gap.toFixed(1)} pts better than market.`
        });
        have.add(pick_id);
      }
    }
  }
}
log(`shop: scanned ${scanned} pre-game games, ${fresh.length} new picks, ${graded} graded`);
for (const p of fresh) log(`  ${p.selection} @ ${p.book_name} ${p.open_odds} (median ${p.market_median}, gap ${p.gap_pts}${p.dk ? ', DK qualifies' : ''})`);

// ---------- save ----------
if (fresh.length || touched.size) {
  for (let attempt = 0; attempt < 4; attempt++) {
    const cur = attempt === 0 ? ledgerFile : await readFile('ledger.json', { picks: [] });
    const base = Array.isArray(cur.data) ? { picks: cur.data } : cur.data;
    const map = new Map((base.picks || []).map((p) => [p.pick_id, p]));
    for (const [id, p] of touched) map.set(id, p);
    for (const p of fresh) if (!map.has(p.pick_id)) map.set(p.pick_id, p);
    const out = Object.assign({}, base, { picks: [...map.values()], shop_auto: { last_run: new Date().toISOString(), graded, logged: fresh.length, scanned } });
    const r = await writeFile('ledger.json', out, cur.sha, `Line-shop run: +${fresh.length} picks, ${graded} graded`);
    if (r.ok) { log('saved'); break; }
    if (r.status !== 409 && r.status !== 422) throw new Error(`PUT ledger.json HTTP ${r.status}`);
    log('ledger changed during the run, merging again'); await sleep(1500);
  }
} else log('nothing to save');
