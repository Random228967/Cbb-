// +EV scanner (shadow picks only). Multi-sport. Free data: SportsbookReview odds boards (8 US books).
// Fair price = median no-vig probability of the OTHER books (basketball lines translated to the bet's line, max 3 pts;
// other sports exact-line only). Logs a pick when DraftKings, FanDuel or Fanatics offers EV >= EV_MIN.
// Backtest (NCAAB 2019-26, SBR, these three books): EV>=5% at close +1.5% ROI (n=2,579), at open +2.7% (n=3,578).
// Estimated EV runs ~3-5x higher than realized, so the app shows both. Grading also records the closing-consensus
// EV of each pick (CLV), the fastest honest signal.
// Writes ev_ledger.json only (never ledger.json). Each pick: one per game-market-side, at the best of the user's books.
import fs from 'node:fs';

const env = process.env;
const REPO = env.GITHUB_REPOSITORY, TOKEN = env.GITHUB_TOKEN, BRANCH = env.GITHUB_REF_NAME || 'main';
const EV_MIN = Number(env.EV_MIN || 0.05), MIN_OTHERS = 4, PRICE_LO = -250, PRICE_HI = 250;
const DRY = !!env.DRY_RUN, FILE = 'ev_ledger.json';
const MINE = { draftkings: 'DraftKings', fanduel: 'FanDuel', fanatics: 'Fanatics' };
const BOOKNAME = { ...MINE, betmgm: 'BetMGM', bet365: 'bet365', bet_rivers_co: 'BetRivers', bet_rivers_ny: 'BetRivers', caesars: 'Caesars', hardrock: 'Hard Rock', espnbet: 'ESPN BET' };
// slope = change in cover/over probability per point of line; maxDiff = how far another book's line may be and still count
const SPORTS = {
  'ncaa-basketball': { label: 'NCAAB', s: [0.033, 3], t: [0.026, 3] },
  'nba-basketball': { label: 'NBA', s: [0.030, 3], t: [0.022, 3] },
  'wnba-basketball': { label: 'WNBA', s: [0.033, 3], t: [0.025, 3] },
  'nfl-football': { label: 'NFL', s: [0, 0], t: [0, 0] },
  'college-football': { label: 'NCAAF', s: [0, 0], t: [0, 0] },
  'nhl-hockey': { label: 'NHL', s: [0, 0], t: [0, 0] },
  'mlb-baseball': { label: 'MLB', s: [0, 0], t: [0, 0] },
};
const PAGES = { s: '', m: 'money-line/full-game/', t: 'totals/full-game/' };
const UA = { 'user-agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36', accept: 'text/html' };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const imp = (o) => (o < 0 ? -o / (-o + 100) : 100 / (o + 100));
const dec = (o) => (o > 0 ? 1 + o / 100 : 1 + 100 / -o);
const median = (a) => { const s = [...a].sort((x, y) => x - y), n = s.length; return n % 2 ? s[(n - 1) / 2] : (s[n / 2 - 1] + s[n / 2]) / 2; };
const okP = (p) => Number.isFinite(p) && Math.abs(p) >= 100 && Math.abs(p) <= 2000;
const etNow = () => new Date(new Date().toLocaleString('en-US', { timeZone: 'America/New_York' }));
const ymd = (d) => `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}`;
const addDays = (s, n) => { const d = new Date(`${s.slice(0, 4)}-${s.slice(4, 6)}-${s.slice(6)}T12:00:00Z`); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10).replace(/-/g, ''); };
const iso = (d) => `${d.slice(0, 4)}-${d.slice(4, 6)}-${d.slice(6, 8)}`;

// ---------- SBR ----------
const cache = new Map();
async function board(sport, day, kind) {
  const key = sport + day + kind; if (cache.has(key)) return cache.get(key);
  const u = `https://www.sportsbookreview.com/betting-odds/${sport}/${PAGES[kind]}?date=${iso(day)}`;
  let rows = null;
  for (let a = 0; a < 3 && rows == null; a++) {
    try {
      const r = await fetch(u, { headers: UA });
      if (r.status === 404) rows = [];
      else if (r.ok) {
        const m = (await r.text()).match(/<script id="__NEXT_DATA__" type="application\/json">(.*?)<\/script>/s);
        rows = m ? (JSON.parse(m[1]).props?.pageProps?.oddsTables || []).flatMap((t) => t?.oddsTableModel?.gameRows || []) : [];
      }
    } catch (e) { /* retry */ }
    if (rows == null) await sleep(2000 * (a + 1));
  }
  await sleep(700);
  cache.set(key, rows || []); return rows || [];
}
// game: {gid, start, final, home, away, hs, as, books:{book:{s:[line,hp,ap], m:[hp,ap], t:[line,op,up]}}}
async function games(sport, day) {
  const out = new Map();
  for (const kind of ['s', 'm', 't']) {
    for (const g of await board(sport, day, kind)) {
      const v = g.gameView || {}; if (!v.gameId) continue;
      const G = out.get(v.gameId) || { gid: String(v.gameId), start: v.startDate, status: v.gameStatusText || '', home: v.homeTeam?.fullName || v.homeTeam?.name, away: v.awayTeam?.fullName || v.awayTeam?.name,
        hs: Number(v.homeTeamScore), as: Number(v.awayTeamScore), books: {} };
      G.final = /final/i.test(G.status);
      for (const o of g.oddsViews || []) {
        const c = o?.currentLine; if (!o?.sportsbook || !c) continue;
        if (Number(c.drawOdds)) continue;                                   // 3-way markets: skip
        const B = G.books[o.sportsbook.replace('bet_rivers_ny', 'bet_rivers_co')] ||= {};
        if (kind === 's' && Number.isFinite(c.homeSpread) && okP(c.homeOdds) && okP(c.awayOdds)) B.s = [c.homeSpread, c.homeOdds, c.awayOdds];
        if (kind === 'm' && okP(c.homeOdds) && okP(c.awayOdds)) B.m = [c.homeOdds, c.awayOdds];
        if (kind === 't' && Number.isFinite(c.total) && okP(c.overOdds) && okP(c.underOdds)) B.t = [c.total, c.overOdds, c.underOdds];
      }
      out.set(v.gameId, G);
    }
  }
  return out;
}
// Probability that side A (home for s/m, over for t) wins at line L, from a set of [book, entry] (excluding `skip`).
function fairA(cfg, mk, ents, L, skip) {
  const v = [];
  for (const [b, e] of ents) {
    if (b === skip) continue;
    if (mk === 'm') { v.push(imp(e[0]) / (imp(e[0]) + imp(e[1]))); continue; }
    const [slope, maxDiff] = cfg[mk];
    const d = L - e[0]; if (Math.abs(d) > maxDiff + 1e-9) continue;
    const p = imp(e[1]) / (imp(e[1]) + imp(e[2]));
    v.push(mk === 's' ? p + slope * d : p - slope * d);
  }
  return v.length >= (skip ? MIN_OTHERS : 3) ? { p: median(v), n: v.length } : null;
}
function sidesOf(mk, e) {   // [side, price, line-for-side]
  if (mk === 'm') return [['home', e[0], null], ['away', e[1], null]];
  if (mk === 's') return [['home', e[1], e[0]], ['away', e[2], -e[0]]];
  return [['over', e[1], e[0]], ['under', e[2], e[0]]];
}
function evFor(cfg, mk, ents, book, side, exclude) {
  const e = ents.find(([b]) => b === book)?.[1]; if (!e) return null;
  const L = mk === 'm' ? null : e[0];
  const f = fairA(cfg, mk, ents, L, exclude ? book : null); if (!f) return null;
  const sd = sidesOf(mk, e).find((x) => x[0] === side);
  const p = side === 'home' || side === 'over' ? f.p : 1 - f.p;
  return { p, n: f.n, price: sd[1], line: sd[2], ev: p * dec(sd[1]) - 1 };
}

// ---------- GitHub contents ----------
const gh = { Authorization: `Bearer ${TOKEN}`, Accept: 'application/vnd.github+json', 'Content-Type': 'application/json' };
async function readFile() {
  if (DRY) return { sha: null, data: fs.existsSync(FILE) ? JSON.parse(fs.readFileSync(FILE, 'utf8')) : { picks: [] } };
  const r = await fetch(`https://api.github.com/repos/${REPO}/contents/${FILE}?ref=${BRANCH}`, { headers: gh });
  if (r.status === 404) return { sha: null, data: { picks: [] } };
  if (!r.ok) throw new Error(`GET ${FILE} HTTP ${r.status}`);
  const j = await r.json();
  let raw = j.content ? Buffer.from(j.content, 'base64').toString('utf8') : '';
  if (!raw && j.download_url) raw = await (await fetch(j.download_url, { headers: gh })).text();
  return { sha: j.sha, data: raw ? JSON.parse(raw) : { picks: [] } };
}
async function writeFile(data, sha, msg) {
  if (DRY) { fs.writeFileSync(FILE, JSON.stringify(data)); return { ok: true }; }
  const body = { message: msg, branch: BRANCH, content: Buffer.from(JSON.stringify(data)).toString('base64') };
  if (sha) body.sha = sha;
  return fetch(`https://api.github.com/repos/${REPO}/contents/${FILE}`, { method: 'PUT', headers: gh, body: JSON.stringify(body) });
}

// ---------- 1) grade ----------
const file = await readFile();
const picks = file.data.picks || [];
const now = Date.now(), touched = new Map();
let graded = 0;
for (const p of picks.filter((x) => x.status === 'OPEN')) {
  if (new Date(p.commence_time).getTime() > now - 2.5 * 3600e3) continue;
  const G = (await games(p.sport, p.sbr_day)).get(p.gid);
  if (!G) { if (now - new Date(p.commence_time).getTime() > 4 * 86400e3) { p.status = 'VOID'; p.note = 'game not found'; touched.set(p.pick_id, p); } continue; }
  if (!G.final || !Number.isFinite(G.hs) || !Number.isFinite(G.as)) continue;
  const mk = p.mk, m = G.hs - G.as, tot = G.hs + G.as;
  let r;
  if (mk === 'm') r = p.side === 'home' ? m : -m;
  else if (mk === 's') r = (p.side === 'home' ? m : -m) + Number(p.line);
  else r = p.side === 'over' ? tot - Number(p.line) : Number(p.line) - tot;
  p.status = r > 0 ? 'WIN' : r < 0 ? 'LOSS' : 'PUSH';
  p.pnl = p.status === 'WIN' ? dec(p.price) - 1 : p.status === 'LOSS' ? -1 : 0;
  // closing consensus (all books' last pre-game prices) at the pick's own line -> CLV
  const ents = Object.entries(G.books).filter(([, B]) => B[mk]).map(([b, B]) => [b, B[mk]]);
  const cfg = SPORTS[p.sport];
  const fakeE = mk === 'm' ? null : (mk === 's' ? [p.side === 'home' ? Number(p.line) : -Number(p.line)] : [Number(p.line)]);
  const f = fairA(cfg, mk, ents, fakeE ? fakeE[0] : null, null);
  if (f) { const pc = p.side === 'home' || p.side === 'over' ? f.p : 1 - f.p; p.close_fair = Number(pc.toFixed(4)); p.clv_ev = Number((pc * dec(p.price) - 1).toFixed(4)); }
  p.score = `${G.away} ${G.as} @ ${G.home} ${G.hs}`; p.graded_at = new Date().toISOString();
  delete p.snapshot;
  touched.set(p.pick_id, p); graded++;
}

// ---------- 2) scan ----------
const have = new Set(picks.map((p) => p.pick_id));
const fresh = []; const scanned = {}; const near = []; const seenG = new Set();
const today = ymd(etNow());
for (const [sport, cfg] of Object.entries(SPORTS)) {
  for (const day of [today, addDays(today, 1)]) {
    for (const G of (await games(sport, day)).values()) {
      if (!G.start || G.final || new Date(G.start).getTime() < now + 10 * 60e3) continue;
      if (seenG.has(sport + G.gid)) continue; seenG.add(sport + G.gid);
      scanned[cfg.label] = (scanned[cfg.label] || 0) + 1;
      for (const mk of ['m', 's', 't']) {
        const ents = Object.entries(G.books).filter(([, B]) => B[mk]).map(([b, B]) => [b, B[mk]]);
        if (ents.length < MIN_OTHERS + 1) continue;
        if (mk === 's' && ents.some(([, e]) => Math.abs(e[0]) > 60)) continue;
        for (const side of mk === 't' ? ['over', 'under'] : ['home', 'away']) {
          const pick_id = `ev_${cfg.label}_${G.gid}_${mk}_${side}`;
          if (have.has(pick_id)) continue;
          const mine = {};
          for (const b of Object.keys(MINE)) {
            const x = evFor(cfg, mk, ents, b, side, true);
            if (x) mine[b] = x;
          }
          const best = Object.entries(mine).filter(([, x]) => x.price >= PRICE_LO && x.price <= PRICE_HI).sort((a, b) => b[1].ev - a[1].ev)[0];
          if (best) near.push(`${cfg.label} ${mk} ${side} ${G.away}@${G.home} ${best[0]} ${best[1].price} line ${best[1].line} fair ${best[1].p.toFixed(3)} n${best[1].n} EV ${(100 * best[1].ev).toFixed(1)}%`);
          if (!best || best[1].ev < EV_MIN) continue;
          const [book, x] = best;
          // sanity: a 'value' this large is usually a stale or wrong line, not a gift
          if (x.ev > 0.25) continue;
          const team = side === 'home' ? G.home : side === 'away' ? G.away : null;
          const sel = mk === 'm' ? `${team} ML` : mk === 's' ? `${team} ${x.line > 0 ? '+' : ''}${x.line}` : `${side === 'over' ? 'Over' : 'Under'} ${x.line}`;
          const fairOdds = x.p >= 0.5 ? -Math.round(100 * x.p / (1 - x.p)) : Math.round(100 * (1 - x.p) / x.p);
          const ts = new Date().toISOString();
          fresh.push({
            pick_id, sport, league: cfg.label, gid: G.gid, sbr_day: day, mk, market: mk === 'm' ? 'moneyline' : mk === 's' ? 'spread' : 'total', side,
            commence_time: G.start, matchup: `${G.away} @ ${G.home}`, home: G.home, away: G.away, selection: sel, line: x.line,
            book, book_name: MINE[book], price: x.price, fair_p: Number(x.p.toFixed(4)), fair_odds: fairOdds, ev: Number(x.ev.toFixed(4)), books_n: x.n + 1,
            alt: Object.fromEntries(Object.entries(mine).filter(([b]) => b !== book).map(([b, y]) => [b, { price: y.price, line: y.line, ev: Number(y.ev.toFixed(4)) }])),
            snapshot: Object.fromEntries(ents.map(([b, e]) => [b, e])),
            status: 'OPEN', pnl: 0, logged_at: ts, is_shadow: true, engine: 'ev-v1',
          });
          have.add(pick_id);
        }
      }
    }
  }
}
log();
if (env.DEBUG) { near.sort((a, b) => parseFloat(b.split('EV ')[1]) - parseFloat(a.split('EV ')[1])); console.log('top candidates:\n  ' + near.slice(0, 15).join('\n  ')); console.log('candidates evaluated:', near.length); }
function log() {
  console.log(`ev: scanned ${JSON.stringify(scanned)} | ${fresh.length} new picks | ${graded} graded`);
  for (const p of fresh) console.log(`  [${p.league}] ${p.selection} @ ${p.book_name} ${p.price > 0 ? '+' : ''}${p.price} | fair ${p.fair_odds > 0 ? '+' : ''}${p.fair_odds} | EV ${(100 * p.ev).toFixed(1)}% | ${p.books_n} books`);
}

// ---------- save ----------
if (fresh.length || touched.size || !file.sha) {
  for (let attempt = 0; attempt < 4; attempt++) {
    const cur = attempt === 0 ? file : await readFile();
    const map = new Map((cur.data.picks || []).map((p) => [p.pick_id, p]));
    for (const [id, p] of touched) map.set(id, p);
    for (const p of fresh) if (!map.has(p.pick_id)) map.set(p.pick_id, p);
    const out = { schema: 'cbb_ev_ledger_v1', picks: [...map.values()], last_run: new Date().toISOString(), ev_min: EV_MIN, scanned, logged: fresh.length, graded };
    const r = await writeFile(out, cur.sha, `+EV scan: +${fresh.length} picks, ${graded} graded`);
    if (r.ok) { console.log('saved'); break; }
    if (r.status !== 409 && r.status !== 422) throw new Error(`PUT ${FILE} HTTP ${r.status}`);
    await sleep(1500);
  }
} else console.log('nothing to save');
