// +EV scanner (shadow picks only). Multi-sport. Free data: SportsbookReview odds boards (8 US books).
// Fair price = median no-vig probability of the OTHER books (basketball lines translated to the bet's line, max 3 pts;
// other sports exact-line only). Logs a pick when DraftKings, FanDuel or Fanatics offers EV >= EV_MIN.
// Backtest (NCAAB 2019-26, SBR, these three books): EV>=5% at close +1.5% ROI (n=2,579), at open +2.7% (n=3,578).
// Estimated EV runs ~3-5x higher than realized, so the app shows both. Grading also records the closing-consensus
// EV of each pick (CLV), the fastest honest signal.
// Writes ev_ledger.json only (never ledger.json). Each pick: one per game-market-side, at the best of the user's books.
import { isLocked, open, seal, loadKey } from './lock.mjs';
import fs from 'node:fs';
import { pushSend } from './push_lib.mjs';   // Dec 20: app web-push alongside ntfy
import { balance, BET_FLOOR } from './credits.mjs';
import { needEdge, bigBet, BIG_U, totalStake } from './bet_rules.mjs';

const env = process.env;
const REPO = env.GITHUB_REPOSITORY, TOKEN = env.GITHUB_TOKEN, BRANCH = env.GITHUB_REF_NAME || 'main';
const EV_MIN = Number(env.EV_MIN || 0.05), MIN_OTHERS = 4, PRICE_LO = -250, PRICE_HI = 250;
const FULL = env.FULL !== '0';   // fast passes (FULL=0): today only, no grading, save only when something new
let NOTIFY = (() => { try { return JSON.parse(fs.readFileSync('auto/notify.json', 'utf8')) || {}; } catch (e) { return {}; } })();   // replaced by the live copy below
const NTFY = env.NTFY_TOPIC || NOTIFY.ntfy_topic || '';
const DRY = !!env.DRY_RUN, FILE = 'ev_ledger.json', PFILE = 'ev_pin_ledger.json', XFILE = 'ev_pass_ledger.json', TFILE = 'ev_testbooks_ledger.json';
// TEST books (Dec 12): books you don't have yet. Same AGREE rule, logged and graded only (never alerts), checked live like a real bet.
const TEST_BOOKS = { caesars: { name: 'Caesars', oa: 'williamhill_us' }, bet_rivers_co: { name: 'BetRivers', oa: 'betrivers' } };
const MAX_GAP_T = 2;
// AGREE rule (Dec 12 history study, Odds API snapshots of Pinnacle + 9 books, 52 college basketball days, 424 bets): a price that beats
// BOTH Pinnacle's no-vig line by 2%+ AND the other US books' median by 1%+ won +15% (Jan-Mar 2026) and +23% (Nov-Dec 2026) ROI;
// spreads/totals won 58%. Pinnacle-only edges (other US books disagree) did not hold up (-5% on 182 bets). College basketball only:
// the NBA had almost no such prices.
// Dec 20: AGREE_PIN raised 2% -> 2.5% at the user's request (Delaware ML -142 was a 2.0%/1.1% edge). On the 67 settled AGREE bets, pin edge < 2.5% went 6-8 (-21% ROI, 14 bets); 2.5%+ went 32-21 (+19% ROI, 53 bets).
const AGREE_PIN = 0.025, AGREE_CONS = 0.01, AGREE_LEAGUES = new Set(['NCAAB']);
const PASS_MIN = Number(env.PASS_MIN || 0.02);   // reviewed-but-passed bets with est. edge in [PASS_MIN, EV_MIN) are logged and graded for comparison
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
  'english-premier-league': { label: 'EPL', three: true, s: [0, 0], t: [0, 0] },   // soccer: 3-way moneyline ('x') + totals
};
const PAGES = { s: '', m: 'money-line/full-game/', t: 'totals/full-game/' };
const UA = { 'user-agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36', accept: 'text/html' };
// Prefer DraftKings/FanDuel over Fanatics when they have the same line within 1% of the edge (their feed prices are more reliable; Fanatics slip links do exist, Dec 18).
const preferLinkable = (list) => {
  const ok = list.sort((a, b) => b[1].ev - a[1].ev);
  if (!ok.length || ok[0][0] !== 'fanatics') return ok[0];
  const alt = ok.find(([b, x]) => b !== 'fanatics' && Number(x.line) === Number(ok[0][1].line) && x.ev >= ok[0][1].ev - 0.01);
  return alt || ok[0];
};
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
  if (rows == null) feedFail.add(`sbr|${sport}|${day}`);   // Dec 18: a failed fetch is not 'no games'
  cache.set(key, rows || []); return rows || [];
}
// game: {gid, start, final, home, away, hs, as, books:{book:{s:[line,hp,ap], m:[hp,ap], t:[line,op,up]}}}
const feedFail = new Set();   // Dec 18: 'src|sport|day' whose fetch failed this pass -> never void picks on that basis
async function sbrGames(sport, day) {
  const out = new Map();
  for (const kind of SPORTS[sport]?.three ? ['s', 't'] : ['s', 'm', 't']) {
    for (const g of await board(sport, day, kind)) {
      const v = g.gameView || {}; if (!v.gameId) continue;
      const G = out.get(String(v.gameId)) || { gid: String(v.gameId), start: v.startDate, status: v.gameStatusText || '', home: v.homeTeam?.fullName || v.homeTeam?.name, away: v.awayTeam?.fullName || v.awayTeam?.name,
        hs: v.homeTeamScore == null ? NaN : Number(v.homeTeamScore), as: v.awayTeamScore == null ? NaN : Number(v.awayTeamScore), books: {},   // Dec 18: null is not 0
        hn: [v.homeTeam?.fullName, v.homeTeam?.name, v.homeTeam?.shortName, v.homeTeam?.displayName, v.homeTeam?.nickname].filter(Boolean), an: [v.awayTeam?.fullName, v.awayTeam?.name, v.awayTeam?.shortName, v.awayTeam?.displayName, v.awayTeam?.nickname].filter(Boolean) };
      G.final = /final/i.test(G.status);
      for (const o of g.oddsViews || []) {
        const c = o?.currentLine; if (!o?.sportsbook || !c) continue;
        const B = G.books[o.sportsbook.replace('bet_rivers_ny', 'bet_rivers_co')] ||= {};
        if (Number(c.drawOdds)) {                                           // 3-way market: soccer only
          if (kind === 's' && SPORTS[sport]?.three && okP(c.homeOdds) && okP(c.drawOdds) && okP(c.awayOdds)) B.x = [c.homeOdds, c.drawOdds, c.awayOdds];
          continue;
        }
        if (kind === 's' && Number.isFinite(c.homeSpread) && okP(c.homeOdds) && okP(c.awayOdds)) B.s = [c.homeSpread, c.homeOdds, c.awayOdds];
        if (kind === 'm' && okP(c.homeOdds) && okP(c.awayOdds)) B.m = [c.homeOdds, c.awayOdds];
        if (kind === 't' && Number.isFinite(c.total) && okP(c.overOdds) && okP(c.underOdds)) B.t = [c.total, c.overOdds, c.underOdds];
      }
      out.set(String(v.gameId), G);
    }
  }
  return out;
}
// Dec 18 fix: SportsbookReview often returns a PARTIAL board (Dec 18: 1 of 35 college games) or only finished games, and the old fallback
// ran only when SBR was completely empty -> the scanner silently skipped most games. Now: whichever source lists more games for that
// sport/day wins. Grading looks up each pick in its own source (gid 'an…' = Action Network, else SBR), so source switches can't orphan picks.
async function games(sport, day) {
  const out = await sbrGames(sport, day);
  if (SPORTS[sport]?.three) return out;
  const A = await anGames(sport, day);
  const up = (m) => [...m.values()].filter((g) => !g.final && new Date(g.start).getTime() > now).length, ua = up(A), us = up(out);
  return ua > us || (ua === us && A.size > out.size) ? A : out;
}
// ---------- Action Network fallback (free, same shape as SBR games) ----------
const AN_LEAGUE = { 'ncaa-basketball': 'ncaab', 'nba-basketball': 'nba', 'wnba-basketball': 'wnba', 'nhl-hockey': 'nhl', 'nfl-football': 'nfl', 'college-football': 'ncaaf', 'mlb-baseball': 'mlb' };
// Maryland ids first, New Jersey ids as backups (DraftKings has no Maryland id on the feed). Fanatics is left out on purpose: the Dec 16 live audit
// showed its prices on this feed were wrong or stale (e.g. Raptors ML -125 vs -170 live; most totals off by 2+ points). DK and FD matched live 4/4.
const AN_BOOK = { 68: 'draftkings', 1997: 'draftkings', 1968: 'fanduel', 69: 'fanduel', 1368: 'betmgm', 75: 'betmgm', 1969: 'caesars', 123: 'caesars', 1964: 'bet_rivers_co', 71: 'bet_rivers_co', 79: 'bet365' };
const AN_PREF = [68, 1968, 69, 1368, 75, 1969, 123, 1964, 71, 79];
const anCache = new Map();
async function anGames(sport, day) {
  const key = sport + day; if (anCache.has(key)) return anCache.get(key);
  const out = new Map(), lg = AN_LEAGUE[sport]; anCache.set(key, out); if (!lg) return out;
  let j = null;
  for (let a = 0; a < 3 && !j; a++) {
    try { const r = await fetch(`https://api.actionnetwork.com/web/v2/scoreboard/${lg}?period=game&bookIds=${AN_PREF.join(',')}&date=${day}`, { headers: { ...UA, accept: 'application/json' } }); if (r.ok) j = await r.json(); else if (a === 2) console.log(`action network ${lg} ${day}: HTTP ${r.status}`); } catch (e) { /* retry */ }
    if (!j) await sleep(2000 * (a + 1));
  }
  if (!j) feedFail.add(`an|${sport}|${day}`);
  for (const g of j?.games || []) {
    const hm = (g.teams || []).find((t) => t.id === g.home_team_id), aw = (g.teams || []).find((t) => t.id === g.away_team_id); if (!hm || !aw) continue;
    const st = String(g.real_status || g.status || ''), bx = g.boxscore || {};
    const G = { gid: 'an' + g.id, start: g.start_time, status: /complete|final|closed/i.test(st) ? 'Final' : st, home: hm.full_name, away: aw.full_name,
      hs: Number(bx.total_home_points ?? hm.score ?? hm.final_score), as: Number(bx.total_away_points ?? aw.score ?? aw.final_score), books: {},
      hn: [hm.full_name, hm.display_name, hm.location, hm.abbr].filter(Boolean), an: [aw.full_name, aw.display_name, aw.location, aw.abbr].filter(Boolean) };
    G.final = /final/i.test(G.status);
    const byBook = {};   // our book name -> [AN id priority]
    for (const [bid, m] of Object.entries(g.markets || {})) { const nm = AN_BOOK[bid]; if (!nm || !m.event) continue; const rank = AN_PREF.indexOf(Number(bid)); if (!byBook[nm] || rank < byBook[nm][0]) byBook[nm] = [rank, m.event]; }
    for (const [nm, [, e]] of Object.entries(byBook)) {
      const B = G.books[nm] ||= {}, ok = (o) => o && okP(o.odds) && o.line_status !== 'suspended';
      const sh = (e.spread || []).find((o) => o.side === 'home' && ok(o)), sa = (e.spread || []).find((o) => o.side === 'away' && ok(o));
      if (sh && sa && Number.isFinite(sh.value) && Math.abs(sh.value + Number(sa.value)) < 1e-9) B.s = [sh.value, sh.odds, sa.odds];   // Dec 18: both sides must be the same line
      const mh = (e.moneyline || []).find((o) => o.side === 'home' && ok(o)), ma = (e.moneyline || []).find((o) => o.side === 'away' && ok(o));
      if (mh && ma) B.m = [mh.odds, ma.odds];
      const to = (e.total || []).find((o) => o.side === 'over' && ok(o)), tu = (e.total || []).find((o) => o.side === 'under' && ok(o));
      if (to && tu && Number.isFinite(to.value) && to.value === tu.value) B.t = [to.value, to.odds, tu.odds];
    }
    out.set(G.gid, G);
  }
  console.log(`action network fallback ${sport} ${day}: ${out.size} games`);
  return out;
}
// ---------- Pinnacle (public guest feed of pinnacle.com; unofficial) ----------
const PIN = 'https://guest.api.arcadia.pinnacle.com/0.1';
const PIN_HDR = { 'user-agent': UA['user-agent'], accept: 'application/json', origin: 'https://www.pinnacle.com', referer: 'https://www.pinnacle.com/' };
const PIN_LEAGUE = { 'english-premier-league': [29, 'England - Premier League'], 'ncaa-basketball': [4, 'NCAA'], 'nba-basketball': [4, 'NBA'], 'wnba-basketball': [4, 'WNBA'], 'nfl-football': [15, 'NFL'], 'college-football': [15, 'NCAA'], 'nhl-hockey': [19, 'NHL'], 'mlb-baseball': [3, 'MLB'] };
const pinStats = { ok: true, games: 0, matched: 0, unmatched: [] };
const pinSportOk = new Set();   // Dec 26 fix: sports whose Pinnacle feed loaded this pass. One sport's failed request used to switch off the ½-unit bets of every sport
const pinArchive = [];   // every Pinnacle pre-game line seen this pass (archived to the odds-data branch below)
async function pinJson(u) { try { const r = await fetch(u, { headers: PIN_HDR }); if (!r.ok) return null; return await r.json(); } catch (e) { return null; } }
const pinLeagues = {};
// returns [{home, away, start, m:[hp,ap], s:[homeLine,hp,ap], t:[total,op,up], lim:{m,s,t}}]
async function pinGames(sport) {
  const L = PIN_LEAGUE[sport]; if (!L) return [];
  // Dec 14 fix (status only): a failed league list (e.g. Pinnacle's 503 "maintenance") used to leave the feed reported as 'ok' with 0 games.
  if (!pinLeagues[L[0]]) { const j = await pinJson(`${PIN}/sports/${L[0]}/leagues?all=false`); if (!Array.isArray(j) || !j.length) { pinStats.ok = false; return []; } pinLeagues[L[0]] = j; }   // a failed list is asked for again by the next sport, never remembered as empty
  const lg = pinLeagues[L[0]].find((x) => x.name === L[1]); if (!lg) { pinSportOk.add(sport); return []; }
  const [mus, mks] = await Promise.all([pinJson(`${PIN}/leagues/${lg.id}/matchups`), pinJson(`${PIN}/leagues/${lg.id}/markets/straight`)]);
  if (!mus || !mks) { pinStats.ok = false; return []; }
  pinSportOk.add(sport);
  const games = new Map();
  for (const m of mus) {
    if (m.type !== 'matchup' || m.parentId || m.isLive) continue;
    const h = (m.participants || []).find((x) => x.alignment === 'home'), a = (m.participants || []).find((x) => x.alignment === 'away');
    if (!h || !a || /\(.*(games|sets|corners)\)/i.test(h.name + a.name)) continue;
    games.set(m.id, { id: m.id, home: h.name, away: a.name, start: m.startTime, lim: {} });
  }
  for (const k of mks) {
    const G = games.get(k.matchupId); if (!G || k.period !== 0 || k.isAlternate || k.status !== 'open') continue;
    const pr = Object.fromEntries((k.prices || []).map((x) => [x.designation, x]));
    const lim = (k.limits || []).find((x) => x.type === 'maxRiskStake')?.amount;
    if (k.type === 'moneyline' && pr.home && pr.away && !pr.draw) { G.m = [pr.home.price, pr.away.price]; G.lim.m = lim; }
    if (k.type === 'moneyline' && pr.home && pr.away && pr.draw) { G.x = [pr.home.price, pr.draw.price, pr.away.price]; G.lim.x = lim; }
    if (k.type === 'spread' && pr.home && pr.away && Number.isFinite(pr.home.points)) { G.s = [pr.home.points, pr.home.price, pr.away.price]; G.lim.s = lim; }
    if (k.type === 'total' && pr.over && pr.under && Number.isFinite(pr.over.points)) { G.t = [pr.over.points, pr.over.price, pr.under.price]; G.lim.t = lim; }
  }
  return [...games.values()];
}
// Team-name canon so the same school matches across feeds (SBR, Pinnacle, The Odds API, Kalshi). Aliases found by comparing the feeds' names, Dec 12.
const ALIAS = [[/^(md|maryland) baltimore county\b/, 'umbc'], [/^uc (riverside|irvine|davis|san diego|santa barbara)\b/, 'cal $1'], [/^(csu|cal st|cs) (fullerton|northridge|bakersfield|sacramento)\b/, 'cs $2'],
  [/^(wisc|wisconsin) (milwaukee|green bay)\b/, '$2'], [/^east tenn st\b/, 'east tennessee st'], [/^nc (wilmington|greensboro|asheville)\b/, 'unc $1'],
  [/^arkansas little rock\b/, 'little rock'], [/^iu indianapolis\b/, 'iu indy'], [/^long island( university)?\b/, 'liu'], [/^illinois chicago\b/, 'uic'],
  [/^miami florida\b/, 'miami fl'], [/^miami ohio\b/, 'miami oh'], [/^loyola (md|maryland)\b/, 'loyola maryland'], [/^umkc\b/, 'kansas city']];
const norm = (x) => { let n = String(x || '').toLowerCase().replace(/\(([a-z]{2})\)/g, ' $1 ').replace(/['’.]/g, '').replace(/&/g, ' and ').replace(/[^a-z0-9 ]/g, ' ')
  .replace(/\b(saint|state|st)\b/g, 'st').replace(/^se /, 'southeast ').replace(/^sw /, 'southwest ').replace(/^ne /, 'northeast ').replace(/\s+/g, ' ').trim();
  for (const [re, to] of ALIAS) n = n.replace(re, to);
  return n; };
const STATE_TAG = / (ca|fl|oh|ny|pa|tx|md|in|il|mn|la|nc|sc)$/;
const oaNorm = (x) => norm(String(x || '').replace(/\(.*?\)/g, ' ')).replace(/\bstate\b/g, 'st').replace(/\bsaint\b/g, 'st').replace(/\s+/g, ' ').trim();
const oaHit = (a, b) => { const x = oaNorm(a), y = oaNorm(b); return x.length >= 3 && y.length >= 3 && (x === y || x.startsWith(y + ' ') || y.startsWith(x + ' ')); };
const nameHit = (pin, names) => {
  const ps = [norm(pin)]; if (STATE_TAG.test(ps[0]) && !/^miami (fl|oh)$/.test(ps[0])) ps.push(ps[0].replace(STATE_TAG, ''));
  return names.some((n) => { const q = norm(n); return ps.some((p) => p.length >= 3 && (q === p || q.startsWith(p + ' ') || p.startsWith(q + ' '))); });
};
// attach .pin to SBR game G (swap sides if Pinnacle lists them the other way)
const swapP = (P) => ({ ...P, x: P.x && [P.x[2], P.x[1], P.x[0]], m: P.m && [P.m[1], P.m[0]], s: P.s && [-P.s[0], P.s[2], P.s[1]], t: P.t, swapped: true });
const exactHit = (a, names) => { const x = norm(a); return x.length >= 3 && names.some((n) => norm(n) === x); };
const teamsOf = (p) => { if (p.home && p.away) return [p.home, p.away]; const [a, h] = String(p.matchup || '').split(' @ '); return [h || '', a || '']; };
function matchPin(G, pgs) {
  const t = new Date(G.start).getTime();
  // Both teams match: feeds can disagree on the start time by hours (Murray St @ Santa Clara, Dec 12: 5 h apart), so allow 12 h.
  // Dec 18 fix: take the CLOSEST start among two-team matches (was: the first one; same teams twice in 12 h = wrong game's line)
  let bestP = null, bestD = Infinity;
  for (const P of pgs) {
    const d = Math.abs(new Date(P.start).getTime() - t); if (d > 12 * 3600e3 || d >= bestD) continue;
    if (nameHit(P.home, G.hn) && nameHit(P.away, G.an)) { bestP = P; bestD = d; }
    else if (nameHit(P.home, G.an) && nameHit(P.away, G.hn)) { bestP = swapP(P); bestD = d; }
  }
  if (bestP) return bestP;
  // One team matches exactly and the start time agrees within 20 min (the other school is spelled differently): accept only if unique.
  const one = pgs.filter((P) => Math.abs(new Date(P.start).getTime() - t) <= 20 * 60e3 &&
    (exactHit(P.home, G.hn) || exactHit(P.away, G.an) || exactHit(P.home, G.an) || exactHit(P.away, G.hn)));
  if (one.length === 1) { const P = one[0]; return exactHit(P.home, G.an) || exactHit(P.away, G.hn) ? swapP(P) : P; }
  return null;
}
// Dec 15 2026 (user-approved): basketball games can't end tied, so the part of a spread move inside (-0.5, +0.5) is worth ~0.
// Translating a spread across zero with the full slope overstated edges (Pinnacle -1.5 vs +0.5 = ~2.6% real, not 6.6%).
// effD = the line difference with that zero band removed (spreads only; totals unchanged). Evidence: research/strategy_tests/t_zero_calib.py.
const effD = (from, to) => { const d = to - from, lo = Math.min(from, to), hi = Math.max(from, to); const ov = Math.max(0, Math.min(hi, 0.5) - Math.max(lo, -0.5)); return Math.sign(d) * (Math.abs(d) - ov); };
// Pinnacle no-vig probability of side at a given line (basketball translates up to 3 pts; others exact line)
function pinFair(cfg, mk, P, side, line) {
  const e = P && P[mk]; if (!e) return null;
  if (mk === 'x') return nv3(e)[X_IDX[side]];
  if (mk === 'm') { const ph = imp(e[0]) / (imp(e[0]) + imp(e[1])); return side === 'home' ? ph : 1 - ph; }
  const [slope, maxDiff] = cfg[mk];
  const pA = imp(e[1]) / (imp(e[1]) + imp(e[2]));
  const L = mk === 's' ? (side === 'home' ? line : -line) : line;      // home line / total
  const d = L - e[0]; if (Math.abs(d) > maxDiff + 1e-9) return null;
  const pa = mk === 's' ? pA + slope * effD(e[0], L) : pA - slope * d;
  return side === 'home' || side === 'over' ? pa : 1 - pa;
}

// ---------- Kalshi (public market data, no key): prediction-market moneyline prices as an extra sharp reference ----------
const KAL_SERIES = { 'ncaa-basketball': 'KXNCAAMBGAME', 'nba-basketball': 'KXNBAGAME', 'wnba-basketball': 'KXWNBAGAME', 'nfl-football': 'KXNFLGAME',
  'college-football': 'KXNCAAFGAME', 'nhl-hockey': 'KXNHLGAME', 'mlb-baseball': 'KXMLBGAME', 'english-premier-league': 'KXEPLGAME' };
const kalCache = {};
async function kalEvents(sport) {
  if (kalCache[sport]) return kalCache[sport];
  const ser = KAL_SERIES[sport]; const out = [];
  if (ser) {
    let cursor = '';
    for (let page = 0; page < 3; page++) {
      try {
        const r = await fetch(`https://api.elections.kalshi.com/trade-api/v2/events?series_ticker=${ser}&status=open&with_nested_markets=true&limit=200${cursor ? '&cursor=' + cursor : ''}`, { headers: { accept: 'application/json', 'user-agent': UA['user-agent'] } });
        if (!r.ok) break; const j = await r.json();
        for (const e of j.events || []) {
          const mk = (e.markets || []).map((m) => ({ name: m.yes_sub_title || '', bid: Number(m.yes_bid_dollars), ask: Number(m.yes_ask_dollars), occ: m.occurrence_datetime || m.expected_expiration_time }))
            .filter((m) => m.bid > 0 && m.ask > 0 && m.ask >= m.bid && m.ask - m.bid <= 0.06);   // two-sided, reasonably tight markets only
          if (mk.length >= 2) out.push({ title: e.title, markets: mk, occ: mk[0].occ });
        }
        cursor = j.cursor; if (!cursor) break;
      } catch (e) { break; }
    }
  }
  return (kalCache[sport] = out);
}
// Kalshi no-vig probability for a pick's side (moneyline 'm' or 3-way 'x'); null if no confident match
function kalFor(evts, p) {
  if (!evts || !evts.length || (p.mk !== 'm' && p.mk !== 'x')) return null;
  const [away, home] = String(p.matchup || '').split(' @ '); const t = new Date(p.commence_time).getTime();
  for (const e of evts) {
    if (e.occ && Math.abs(new Date(e.occ).getTime() - t) > 8 * 3600e3) continue;
    const mh = e.markets.find((m) => nameHit(m.name, [home])), ma = e.markets.find((m) => nameHit(m.name, [away]));
    if (!mh || !ma || mh === ma) continue;
    const md = e.markets.find((m) => /^(tie|draw)$/i.test(m.name));
    if (p.mk === 'x' && !md) continue;
    const mids = { home: (mh.bid + mh.ask) / 2, away: (ma.bid + ma.ask) / 2, draw: md ? (md.bid + md.ask) / 2 : 0 };
    const tot = mids.home + mids.away + mids.draw; if (!(tot > 0.8 && tot < 1.2)) continue;
    return mids[p.side] / tot;
  }
  return null;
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
    v.push(mk === 's' ? p + slope * effD(e[0], L) : p - slope * d);
  }
  return v.length >= (skip ? MIN_OTHERS : 3) ? { p: median(v), n: v.length } : null;
}
// 3-way (soccer) fair: median no-vig probability per outcome across books, renormalised
const nv3 = (e) => { const q = e.map(imp), t = q[0] + q[1] + q[2]; return q.map((x) => x / t); };
function fair3(ents, skip) {
  const v = ents.filter(([b]) => b !== skip).map(([, e]) => nv3(e));
  if (v.length < (skip ? MIN_OTHERS : 3)) return null;
  const m = [0, 1, 2].map((i) => median(v.map((x) => x[i]))), t = m[0] + m[1] + m[2];
  return { p3: m.map((x) => x / t), n: v.length };
}
const X_IDX = { home: 0, draw: 1, away: 2 };
function sidesOf(mk, e) {   // [side, price, line-for-side]
  if (mk === 'x') return [['home', e[0], null], ['draw', e[1], null], ['away', e[2], null]];
  if (mk === 'm') return [['home', e[0], null], ['away', e[1], null]];
  if (mk === 's') return [['home', e[1], e[0]], ['away', e[2], -e[0]]];
  return [['over', e[1], e[0]], ['under', e[2], e[0]]];
}
function evFor(cfg, mk, ents, book, side, exclude) {
  const e = ents.find(([b]) => b === book)?.[1]; if (!e) return null;
  if (mk === 'x') { const f3 = fair3(ents, exclude ? book : null); if (!f3) return null; const p = f3.p3[X_IDX[side]], price = e[X_IDX[side]]; return { p, n: f3.n, price, line: null, ev: p * dec(price) - 1 }; }
  const L = mk === 'm' ? null : e[0];
  const f = fairA(cfg, mk, ents, L, exclude ? book : null); if (!f) return null;
  const sd = sidesOf(mk, e).find((x) => x[0] === side);
  const p = side === 'home' || side === 'over' ? f.p : 1 - f.p;
  return { p, n: f.n, price: sd[1], line: sd[2], ev: p * dec(sd[1]) - 1 };
}

// ---------- GitHub contents ----------
const gh = { Authorization: `Bearer ${TOKEN}`, Accept: 'application/vnd.github+json', 'Content-Type': 'application/json' };
async function readFile(FILE = 'ev_ledger.json') {
  if (DRY) return { sha: null, data: fs.existsSync(FILE) ? JSON.parse(fs.readFileSync(FILE, 'utf8')) : { picks: [] } };
  const r = await fetch(`https://api.github.com/repos/${REPO}/contents/${FILE}?ref=${BRANCH}`, { headers: gh });
  if (r.status === 404) return { sha: null, data: { picks: [] } };
  if (!r.ok) throw new Error(`GET ${FILE} HTTP ${r.status}`);
  const j = await r.json();
  let raw = j.content ? Buffer.from(j.content, 'base64').toString('utf8') : '';
  if (!raw && j.sha) { const b = await fetch(`https://api.github.com/repos/${REPO}/git/blobs/${j.sha}`, { headers: gh }); if (!b.ok) throw new Error(`GET ${FILE} blob HTTP ${b.status}`); raw = Buffer.from((await b.json()).content || '', 'base64').toString('utf8'); }
  if (!raw.trim()) throw new Error(`GET ${FILE}: empty reply`);   // Dec 21: an empty reply must never be saved back as an empty ledger
  if (isLocked(raw)) raw = open(raw, loadKey());   // password lock
  return { sha: j.sha, data: JSON.parse(raw), locked: true };
}
async function writeFile(data, sha, msg, FILE = 'ev_ledger.json') {
  if (DRY) { fs.writeFileSync(FILE, JSON.stringify(data)); return { ok: true }; }
  const body = { message: msg, branch: BRANCH, content: Buffer.from(seal(JSON.stringify(data), loadKey())).toString('base64') };
  if (sha) body.sha = sha;
  return fetch(`https://api.github.com/repos/${REPO}/contents/${FILE}`, { method: 'PUT', headers: gh, body: JSON.stringify(body) }).catch((e) => ({ ok: false, status: 599 }));
}

// ---------- 1) grade ----------
// Dec 18 fix: read auto/notify.json from the repo every pass. A scan window runs ~5.5 h on the commit it started with, so pausing alerts
// (alerts / agree_alerts = 'paused', e.g. the approved 25-alert rule) used to take effect only at the next window.
if (!DRY) try { const nf = await readFile('auto/notify.json'); if (nf.sha && nf.data && typeof nf.data === 'object' && !Array.isArray(nf.data)) NOTIFY = nf.data; } catch (e) { console.log('notify.json live read failed, using the checkout copy:', e.message); }
const file = await readFile();
const pfile = await readFile(PFILE);
const xfile = await readFile(XFILE);
const tfile = await readFile(TFILE);
const picks = file.data.picks || [], ppicks = pfile.data.picks || [], xpicks = xfile.data.picks || [], tpicks = tfile.data.picks || [];
// Dec 18 fix: field-level merge on save. A save that hits a conflict (another run wrote first) used to overwrite each touched pick with
// this run's whole copy, erasing fields the other run set (bet, alerted_at, stake_u, a grade). Now only the fields THIS run changed are
// applied on top of the fresh copy, and a grade, a bet flag or an alert time is never removed.
const ORIG = new Map();
for (const [nm, arr] of [['ev', picks], ['pin', ppicks], ['pass', xpicks], ['tb', tpicks]]) for (const p of arr) ORIG.set(nm + '|' + p.pick_id, JSON.stringify(p));
function mergeTouched(map, nm, touchedMap) {
  for (const [id, p] of touchedMap) {
    const base = map.get(id), o = ORIG.get(nm + '|' + id);
    if (!base || !o) { map.set(id, p); continue; }
    const orig = JSON.parse(o), out = { ...base };
    for (const k of new Set([...Object.keys(p), ...Object.keys(orig)])) {
      if (JSON.stringify(p[k]) === JSON.stringify(orig[k])) continue;
      if (p[k] === undefined) delete out[k]; else out[k] = p[k];
    }
    if (/^(WIN|LOSS|PUSH|VOID)$/.test(base.status) && out.status === 'OPEN') for (const k of ['status', 'pnl', 'score', 'graded_at', 'note']) out[k] = base[k];
    for (const k of ['bet', 'alerted_at', 'stake_u', 'slip_price', 'slip_link', 'bet_kind']) if (base[k] != null && out[k] == null) out[k] = base[k];
    map.set(id, out);
  }
}
const ptouched = new Map(), xtouched = new Map(), ttouched = new Map();
const LATE = Date.now() < (Date.parse(NOTIFY.late_until || '') || 0);   // one-off: keep betting past midnight until this time (auto/notify.json)
const QUIET_LOG = !LATE && ((d) => d.getHours() * 60 + d.getMinutes() < 7 * 60 + 15)(etNow());   // test bets only when you'd be betting (7:15 AM - midnight ET)
const now = Date.now(), touched = new Map();
// Dec 16: Fanatics prices from the free feed were wrong (audit vs live). Un-started, un-bet Fanatics picks logged before the fix are voided so they don't pollute the record.
for (const [arr, T] of [[picks, touched], [ppicks, ptouched], [xpicks, xtouched]]) for (const p of arr) if (p.status === 'OPEN' && p.book === 'fanatics' && !p.bet && Date.parse(p.logged_at) < Date.parse('2026-12-16T21:45:00Z') && Date.parse(p.commence_time) > now) { p.status = 'VOID'; p.note = 'Fanatics feed price unverified (Dec 16 audit)'; T.set(p.pick_id, p); }
let graded = 0;
for (const [p, T] of [...picks.map((x) => [x, touched]), ...ppicks.map((x) => [x, ptouched]), ...xpicks.map((x) => [x, xtouched]), ...tpicks.map((x) => [x, ttouched])].filter(([x]) => x.status === 'OPEN')) {
  if (!FULL || new Date(p.commence_time).getTime() > now - 2.5 * 3600e3) continue;
  // Dec 18 fix: picks logged from the Action Network fallback (gid 'an…') are graded from Action Network directly. games() only falls back
  // when SportsbookReview's board is EMPTY, and SBR still lists finished games for past dates, so 'an' picks were never found (and would
  // have been voided as 'game not found' after 4 days, real bets included).
  const isAn = String(p.gid).startsWith('an');
  let G = (isAn ? await anGames(p.sport, p.sbr_day) : await sbrGames(p.sport, p.sbr_day)).get(String(p.gid));   // ids as text on both sides
  let flip = false;
  if (!G || ((!G.final || !Number.isFinite(G.hs)) && now - new Date(p.commence_time).getTime() > 6 * 3600e3)) {   // Dec 21: also when its own source is stuck before 'final'. Dec 18: not in its own source -> find the same game in the other source by teams + start (home/away may be swapped)
    const [h, a] = teamsOf(p), t0 = new Date(p.commence_time).getTime();
    for (const X of (isAn ? await sbrGames(p.sport, p.sbr_day) : await anGames(p.sport, p.sbr_day)).values()) {
      if (Math.abs(new Date(X.start).getTime() - t0) > 3 * 3600e3 || (G && !X.final)) continue;
      if (nameHit(h, X.hn) && nameHit(a, X.an)) { G = X; break; }
      if (nameHit(h, X.an) && nameHit(a, X.hn)) { G = X; flip = true; break; }
    }
    if (G && flip) G = { ...G, home: G.away, away: G.home, hs: G.as, as: G.hs, books: {} };   // orient to the pick's home/away (books not needed for grading)
  }
  const failed = feedFail.has(`sbr|${p.sport}|${p.sbr_day}`) || feedFail.has(`an|${p.sport}|${p.sbr_day}`);
  if (!G) { if (!failed && now - new Date(p.commence_time).getTime() > 4 * 86400e3) { if (p.bet) { if (!p.note) { p.note = 'game not found in either feed: grade by hand'; T.set(p.pick_id, p); } } else { p.status = 'VOID'; p.note = 'game not found'; T.set(p.pick_id, p); } } continue; }
  if (!G.final || !Number.isFinite(G.hs) || !Number.isFinite(G.as)) { if (now - new Date(p.commence_time).getTime() > 3 * 86400e3) { if (p.bet) { if (!p.note) { p.note = 'no final score after 3 days: check your sportsbook and grade by hand'; T.set(p.pick_id, p); } continue; } p.status = 'VOID'; p.note = 'no final score after 3 days (postponed/cancelled)'; T.set(p.pick_id, p); } continue; }
  const mk = p.mk, m = G.hs - G.as, tot = G.hs + G.as;
  let r;
  if (mk === 'x') r = p.side === 'draw' ? (m === 0 ? 1 : -1) : m === 0 ? -1 : p.side === 'home' ? m : -m;   // Jan 1 fix: in a 3-way market a draw loses a bet on either team
  else if (mk === 'm') r = p.side === 'home' ? m : -m;
  else if (mk === 's') r = (p.side === 'home' ? m : -m) + Number(p.line);
  else r = p.side === 'over' ? tot - Number(p.line) : Number(p.line) - tot;
  p.status = r > 0 ? 'WIN' : r < 0 ? 'LOSS' : 'PUSH';
  const gp = p.bet && Number.isFinite(Number(p.slip_price)) ? Number(p.slip_price) : p.engine === 'test-books' && Number.isFinite(Number(p.live_price)) ? Number(p.live_price) : p.price;   // bets: the price you were sent to
  p.pnl = p.status === 'WIN' ? dec(gp) - 1 : p.status === 'LOSS' ? -1 : 0;
  // closing consensus (all books' last pre-game prices) at the pick's own line -> CLV at gp, the same price the pick is graded at (Dec 27 fix: was the first logged price)
  const ents = Object.entries(G.books).filter(([, B]) => B[mk]).map(([b, B]) => [b, B[mk]]);
  const cfg = SPORTS[p.sport];
  const fakeE = mk === 'm' ? null : (mk === 's' ? [p.side === 'home' ? Number(p.line) : -Number(p.line)] : [Number(p.line)]);
  const f = mk === 'x' ? ((q) => q && { p: q.p3[X_IDX[p.side]] })(fair3(ents, null)) : fairA(cfg, mk, ents, fakeE ? fakeE[0] : null, null);
  if (f && mk === 'x') { p.close_fair = Number(f.p.toFixed(4)); p.clv_ev = Number((f.p * dec(gp) - 1).toFixed(4)); }
  else if (f) { const pc = p.side === 'home' || p.side === 'over' ? f.p : 1 - f.p; p.close_fair = Number(pc.toFixed(4)); p.clv_ev = Number((pc * dec(gp) - 1).toFixed(4)); }
  if (isFinite(p.pin_close_fair)) p.pin_clv_ev = Number((p.pin_close_fair * dec(gp) - 1).toFixed(4));
  if (isFinite(p.kal_close_p)) p.kal_clv_ev = Number((p.kal_close_p * dec(gp) - 1).toFixed(4));
  p.score = `${G.away} ${G.as} @ ${G.home} ${G.hs}`; p.graded_at = new Date().toISOString();
  delete p.snapshot;
  T.set(p.pick_id, p); graded++;
}

// ---------- college football postseason: College Football Playoff games only (auto/cfp.json) ----------
// Other bowls are skipped: they don't count, so team motivation (opt-outs, coaching changes) is too unpredictable.
let CFP = null; try { CFP = JSON.parse(fs.readFileSync(new URL('./cfp.json', import.meta.url), 'utf8')); } catch (e) { console.log('cfp.json missing: all bowls scanned'); }
const normTeam = (t) => String(t || '').toLowerCase().replace(/\(.*?\)/g, ' ').replace(/[^a-z ]/g, '').replace(/\s+/g, ' ').trim();
const CFP_SET = new Set((CFP?.teams || []).map(normTeam));
const skipBowl = (sport, start, home, away) => {
  if (sport !== 'college-football' || !CFP) return false;
  const d = new Date(start).toLocaleDateString('en-CA', { timeZone: 'America/New_York' });
  if (d < CFP.postseason_from || d >= CFP.postseason_until) return false;
  return !(CFP_SET.has(normTeam(home)) && CFP_SET.has(normTeam(away)));
};
let bowlVoids = 0;
for (const [p, T] of [...picks.map((x) => [x, touched]), ...ppicks.map((x) => [x, ptouched]), ...xpicks.map((x) => [x, xtouched]), ...tpicks.map((x) => [x, ttouched])]) {
  if (p.status !== 'OPEN') continue;
  const [away, home] = String(p.matchup || '').split(' @ ');
  if (skipBowl(p.sport, p.commence_time, home, away)) { p.status = 'VOID'; p.note = 'non-playoff bowl game (excluded)'; T.set(p.pick_id, p); bowlVoids++; }
}
if (bowlVoids) console.log(`voided ${bowlVoids} picks on non-playoff bowl games`);

// ---------- 2) scan ----------
const have = new Set([...picks, ...ppicks, ...xpicks, ...tpicks].map((p) => p.pick_id));
// Dec 18 fix: the same game can appear under two ids (SBR numeric vs Action Network 'an…') when the source switches. Before logging a
// pick, look for an existing pick on the same game/market/side under ANOTHER id (team names + start within 3 h; home/away may be swapped
// between sources). Without this, a source switch could log and ALERT the same bet twice, or both sides of one game.
function crossDup(id, G, mk, side) {
  const head = id.slice(0, id.indexOf('_' + G.gid + '_')), tail = `_${mk}_`, t = new Date(G.start).getTime();
  for (const p of [...picks, ...ppicks, ...xpicks, ...tpicks, ...fresh, ...freshP, ...freshX, ...freshT]) {
    if (p.pick_id === id || String(p.gid) === String(G.gid) || !p.pick_id.startsWith(head + '_') || !p.pick_id.includes(tail)) continue;
    if (Math.abs(new Date(p.commence_time).getTime() - t) > 3 * 3600e3) continue;
    const [h, a] = teamsOf(p);
    const same = nameHit(h, G.hn) && nameHit(a, G.an), swapped = !same && nameHit(h, G.an) && nameHit(a, G.hn);
    if (!same && !swapped) continue;
    const want = mk === 't' || side === 'draw' || !swapped ? side : side === 'home' ? 'away' : 'home';
    if (p.side === want) return true;
  }
  return false;
}
const before = new Set(have); let urgent = false;
const openBy = new Map(); for (const [p, T] of [...picks.map((x) => [x, touched]), ...ppicks.map((x) => [x, ptouched]), ...xpicks.map((x) => [x, xtouched]), ...tpicks.map((x) => [x, ttouched])]) if (p.status === 'OPEN') (openBy.get(p.sport + p.gid) || openBy.set(p.sport + p.gid, []).get(p.sport + p.gid)).push([p, T]);
const freshP = [], freshX = [], freshT = [];
const pinSeenGame = new Set(), pinNow = new Set(), pinFarBad = new Set();
const fresh = []; const scanned = {}; const near = []; const seenG = new Set();
const today = ymd(etNow());
const IN_SEASON = { 'ncaa-basketball': [11, 4], 'nba-basketball': [10, 6], 'wnba-basketball': [5, 10], 'nfl-football': [9, 2], 'college-football': [8, 1], 'nhl-hockey': [10, 6], 'mlb-baseball': [3, 11], 'english-premier-league': [8, 5] };
const inSeason = (sport) => { const r = IN_SEASON[sport]; if (!r) return true; const mo = etNow().getMonth() + 1; return r[0] <= r[1] ? mo >= r[0] && mo <= r[1] : mo >= r[0] || mo <= r[1]; };
for (const [sport, cfg] of Object.entries(SPORTS)) {
 if (!inSeason(sport)) continue;
 try {
  const pgs = await pinGames(sport);
  for (const g of pgs) pinArchive.push({ ...g, lg: cfg.label });
  if (env.DEBUG && pgs.length) console.log(`PINLIST ${sport}: ` + pgs.map((g) => `${g.away} @ ${g.home} ${String(g.start).slice(5, 16)}`).join(' | '));
  // Dec 19: fast passes also scan tomorrow's games as soon as Pinnacle lists one (they used to wait for the 20-min full pass).
  const etOf = (iso) => ymd(new Date(new Date(iso).toLocaleString('en-US', { timeZone: 'America/New_York' })));
  const pinTomorrow = pgs.some((g) => g.start && etOf(g.start) === addDays(today, 1));
  for (const day of FULL || pinTomorrow ? [today, addDays(today, 1)] : [today]) {
    for (const G of (await games(sport, day)).values()) {
      if (!G.start || G.final || new Date(G.start).getTime() < now + 10 * 60e3) continue;
      const al = [...picks, ...ppicks, ...xpicks, ...tpicks].find((p) => p.status === 'OPEN' && p.sport === sport && Math.abs(new Date(p.commence_time).getTime() - new Date(G.start).getTime()) <= 3 * 3600e3 && ((t) => nameHit(t[0], G.hn) && nameHit(t[1], G.an))(teamsOf(p)));
      if (al) G.gid = String(al.gid);
      if (seenG.has(sport + G.gid)) continue; seenG.add(sport + G.gid);
      if (skipBowl(sport, G.start, G.home, G.away)) continue;                    // non-playoff bowl
      scanned[cfg.label] = (scanned[cfg.label] || 0) + 1;
      const P = pgs.length ? matchPin(G, pgs) : null;
      if (P) pinSeenGame.add(sport + G.gid);   // Dec 18: Pinnacle priced this game THIS pass (bet decisions need a current Pinnacle number)
      if (pgs.length) { pinStats.games++; if (P) pinStats.matched++; else if (pinStats.unmatched.length < 12) pinStats.unmatched.push(`${cfg.label}: ${G.away} @ ${G.home}`); }
      // last Pinnacle price seen before the game = Pinnacle 'close' for every open pick on this game
      for (const [op, T] of openBy.get(sport + G.gid) || []) {
        const pf = P && pinFair(cfg, op.mk, P, op.side, op.line); if (pf != null) pinNow.add(op.pick_id);
        // Dec 21 fix: a Pinnacle move of more than 3 points can't be priced (pf is null), so the 'Skip it' text never went out for the biggest moves
        if (P && pf == null && op.bet && (op.mk === 's' || op.mk === 't') && P[op.mk] && cfg[op.mk]?.[0]) { const d = (op.mk === 's' && op.side === 'away' ? -Number(op.line) : Number(op.line)) - P[op.mk][0]; if (Math.abs(d) > 3 && (op.side === 'home' || op.side === 'under' ? d < 0 : d > 0)) pinFarBad.add(op.pick_id); }
        if (op.pin_posted !== !!P && !(op.pin_posted && !P)) { op.pin_posted = !!P; T.set(op.pick_id, op); }            // Pinnacle posted the game since (never flips back)
        if (P && op.fair_src === 'consensus' && op.pin_ev == null && pf != null) { op.pin_ev = Number((pf * dec(op.price) - 1).toFixed(4)); T.set(op.pick_id, op); }
        if (pf != null && pf !== op.pin_close_fair) { op.pin_close_fair = Number(pf.toFixed(4)); op.pin_close_at = new Date().toISOString(); T.set(op.pick_id, op); if (new Date(G.start).getTime() - now < 20 * 60e3) urgent = true; }
      }
      for (const mk of cfg.three ? ['x', 't'] : ['m', 's', 't']) {
        const ents = Object.entries(G.books).filter(([, B]) => B[mk]).map(([b, B]) => [b, B[mk]]);
        if (ents.length < MIN_OTHERS + 1) continue;
        if (mk === 's' && ents.some(([, e]) => Math.abs(e[0]) > 60)) continue;
        for (const side of mk === 't' ? ['over', 'under'] : mk === 'x' ? ['home', 'draw', 'away'] : ['home', 'away']) {
          const pick_id = `ev_${cfg.label}_${G.gid}_${mk}_${side}`;
          const pid2 = `evp_${cfg.label}_${G.gid}_${mk}_${side}`;
          if (P && !have.has(pid2) && !crossDup(pid2, G, mk, side)) {
            const pm = {};
            for (const b of Object.keys(MINE)) {
              const e = G.books[b]?.[mk]; if (!e) continue;
              const sd = sidesOf(mk, e).find((x) => x[0] === side);
              const pf = pinFair(cfg, mk, P, side, sd[2]); if (pf == null) continue;
              pm[b] = { p: pf, price: sd[1], line: sd[2], ev: pf * dec(sd[1]) - 1 };
            }
            const bp = preferLinkable(Object.entries(pm).filter(([, x]) => x.price >= PRICE_LO && x.price <= (mk === 'x' ? 300 : PRICE_HI)));
            if (bp && bp[1].ev >= EV_MIN && bp[1].ev <= 0.25) {
              const [book, x] = bp;
              const team = side === 'home' ? G.home : side === 'away' ? G.away : null;
              const sel = mk === 'x' ? (side === 'draw' ? 'Draw' : `${team} to win`) : mk === 'm' ? `${team} ML` : mk === 's' ? `${team} ${x.line > 0 ? '+' : ''}${x.line}` : `${side === 'over' ? 'Over' : 'Under'} ${x.line}`;
              const cons = evFor(cfg, mk, Object.entries(G.books).filter(([, B]) => B[mk]).map(([b, B]) => [b, B[mk]]), book, side, true);
              freshP.push({ pick_id: pid2, sport, league: cfg.label, gid: G.gid, sbr_day: day, mk, market: mk === 'x' ? 'moneyline (3-way)' : mk === 'm' ? 'moneyline' : mk === 's' ? 'spread' : 'total', side,
                commence_time: G.start, matchup: `${G.away} @ ${G.home}`, selection: sel, line: x.line, book, book_name: MINE[book], price: x.price,
                fair_src: 'pinnacle', fair_p: Number(x.p.toFixed(4)), ev: Number(x.ev.toFixed(4)), cons_ev: cons ? Number(cons.ev.toFixed(4)) : null,
                pin: { home: P.home, away: P.away, [mk]: P[mk], limit: P.lim[mk] ?? null, swapped: !!P.swapped },
                snapshot: Object.fromEntries(Object.entries(G.books).filter(([, B]) => B[mk]).map(([b, B]) => [b, B[mk]])),
                status: 'OPEN', pnl: 0, logged_at: new Date().toISOString(), is_shadow: true, engine: 'ev-pin' });
              have.add(pid2);
            }
          }
          if (AGREE_LEAGUES.has(cfg.label) && P && !QUIET_LOG) for (const [tb, T] of Object.entries(TEST_BOOKS)) {
            const tid = `tb_${tb}_${cfg.label}_${G.gid}_${mk}_${side}`; if (have.has(tid) || crossDup(tid, G, mk, side)) continue;
            const x = evFor(cfg, mk, ents, tb, side, true); if (!x || x.price < PRICE_LO || x.price > PRICE_HI || x.ev < AGREE_CONS || x.ev > 0.25) continue;
            const pq = pinFair(cfg, mk, P, side, x.line); const pe = pq == null ? null : pq * dec(x.price) - 1;
            if (pe == null || pe < AGREE_PIN) continue;
            const others = ents.filter(([b]) => b !== tb).map(([, e]) => e[0]);
            const gap = (mk === 's' || mk === 't') && others.length ? Math.abs(ents.find(([b]) => b === tb)[1][0] - median(others)) : 0;
            if (gap > MAX_GAP_T + 1e-9) continue;
            const team = side === 'home' ? G.home : side === 'away' ? G.away : null;
            const sel = mk === 'm' ? `${team} ML` : mk === 's' ? `${team} ${x.line > 0 ? '+' : ''}${x.line}` : `${side === 'over' ? 'Over' : 'Under'} ${x.line}`;
            freshT.push({ pick_id: tid, sport, league: cfg.label, gid: G.gid, sbr_day: day, mk, side, commence_time: G.start, matchup: `${G.away} @ ${G.home}`, home: G.home, away: G.away, selection: sel, line: x.line,
              book: tb, book_name: T.name, oa_key: T.oa, price: x.price, fair_p: Number(x.p.toFixed(4)), ev: Number(x.ev.toFixed(4)), pin_ev: Number(pe.toFixed(4)), line_gap: gap, pin_limit: P?.lim?.[mk] ?? null,
              pin_posted: !!P, status: 'OPEN', pnl: 0, logged_at: new Date().toISOString(), is_shadow: true, engine: 'test-books' });
            have.add(tid);
          }
          if (have.has(pick_id) || crossDup(pick_id, G, mk, side)) continue;
          const mine = {};
          for (const b of Object.keys(MINE)) {
            const x = evFor(cfg, mk, ents, b, side, true);
            if (x) mine[b] = x;
          }
          const best = preferLinkable(Object.entries(mine).filter(([, x]) => x.price >= PRICE_LO && x.price <= (mk === 'x' ? 300 : PRICE_HI)));
          if (best) near.push(`${cfg.label} ${mk} ${side} ${G.away}@${G.home} ${best[0]} ${best[1].price} line ${best[1].line} fair ${best[1].p.toFixed(3)} n${best[1].n} EV ${(100 * best[1].ev).toFixed(1)}%`);
          const bestPin = best && P ? ((q) => q == null ? null : q * dec(best[1].price) - 1)(pinFair(cfg, mk, P, side, best[1].line)) : null;
          const agree = !!best && AGREE_LEAGUES.has(cfg.label) && best[1].ev >= AGREE_CONS && bestPin != null && bestPin >= AGREE_PIN && best[1].ev < EV_MIN;
          if (best && best[1].ev >= PASS_MIN && best[1].ev < EV_MIN && !agree) {
            const xid = `pass_${cfg.label}_${G.gid}_${mk}_${side}`;
            if (!have.has(xid) && !crossDup(xid, G, mk, side)) {
              const [xb, xx] = best, team = side === 'home' ? G.home : side === 'away' ? G.away : null;
              const sel = mk === 'x' ? (side === 'draw' ? 'Draw' : `${team} to win`) : mk === 'm' ? `${team} ML` : mk === 's' ? `${team} ${xx.line > 0 ? '+' : ''}${xx.line}` : `${side === 'over' ? 'Over' : 'Under'} ${xx.line}`;
              const pq = P ? pinFair(cfg, mk, P, side, xx.line) : null;
              freshX.push({ pick_id: xid, sport, league: cfg.label, gid: G.gid, sbr_day: day, mk, side, commence_time: G.start, matchup: `${G.away} @ ${G.home}`, selection: sel, line: xx.line,
                book: xb, book_name: MINE[xb], price: xx.price, fair_p: Number(xx.p.toFixed(4)), ev: Number(xx.ev.toFixed(4)), pin_ev: pq == null ? null : Number((pq * dec(xx.price) - 1).toFixed(4)), pin_limit: P?.lim?.[mk] ?? null,
                pin_posted: !!P, status: 'OPEN', pnl: 0, logged_at: new Date().toISOString(), is_shadow: true, engine: 'ev-pass' });
              have.add(xid);
            }
          }
          if (!best || (best[1].ev < EV_MIN && !agree)) continue;
          const [book, x] = best;
          // sanity: a 'value' this large is usually a stale or wrong line, not a gift
          if (x.ev > 0.25) continue;
          const team = side === 'home' ? G.home : side === 'away' ? G.away : null;
          const sel = mk === 'x' ? (side === 'draw' ? 'Draw' : `${team} to win`) : mk === 'm' ? `${team} ML` : mk === 's' ? `${team} ${x.line > 0 ? '+' : ''}${x.line}` : `${side === 'over' ? 'Over' : 'Under'} ${x.line}`;
          const fairOdds = x.p >= 0.5 ? -Math.round(100 * x.p / (1 - x.p)) : Math.round(100 * (1 - x.p) / x.p);
          const ts = new Date().toISOString();
          fresh.push({
            pick_id, sport, league: cfg.label, gid: G.gid, sbr_day: day, mk, market: mk === 'x' ? 'moneyline (3-way)' : mk === 'm' ? 'moneyline' : mk === 's' ? 'spread' : 'total', side,
            commence_time: G.start, matchup: `${G.away} @ ${G.home}`, home: G.home, away: G.away, selection: sel, line: x.line,
            book, book_name: MINE[book], price: x.price, fair_p: Number(x.p.toFixed(4)), fair_odds: fairOdds, ev: Number(x.ev.toFixed(4)), books_n: x.n + 1,
            alt: Object.fromEntries(Object.entries(mine).filter(([b]) => b !== book).map(([b, y]) => [b, { price: y.price, line: y.line, ev: Number(y.ev.toFixed(4)) }])),
            snapshot: Object.fromEntries(ents.map(([b, e]) => [b, e])), fair_src: 'consensus',
            pin_ev: P ? ((q) => q == null ? null : Number((q * dec(x.price) - 1).toFixed(4)))(pinFair(cfg, mk, P, side, x.line)) : null, pin_posted: !!P, pin_limit: P?.lim?.[mk] ?? null,
            status: 'OPEN', pnl: 0, logged_at: ts, is_shadow: true, engine: 'ev-v1', ...(agree ? { agree_rule: true } : {}),
          });
          have.add(pick_id);
        }
      }
    }
  }
 } catch (e) { console.log(`scan error in ${sport} (other sports continue):`, e.message); }
}
// ---------- bet-slip links (Odds API, 1 credit per sport+market) for picks BOTH methods agree on ----------
const ODDS_KEY = NOTIFY.odds_api === 'off' ? '' : (env.ODDS_API_KEY || '');   // Dec 22 (user): notify.json odds_api 'off' = no paid calls; without a live check no pick can become a bet
if (NOTIFY.odds_api === 'off') console.log('Odds API switched off: no live checks; only college totals can alert, from the free feed');
// Live checks are the only thing that turns a pick into a bet, so they get the Odds API budget: spread what's left evenly over the rest of the month.
const CREDIT_FLOOR = BET_FLOOR, PAPER_FLOOR = 3000;   // Dec 21 fix: was 40; the user's rule is 3,000 (2,500 through Dec 31 2026, see credits.mjs). Test books and price samples are not bets: always 3,000
const linkLog0 = file.data.link_calls || {}, etDay0 = ymd(etNow());
const liveLeft = ODDS_KEY && !DRY ? await balance() : null;   // Dec 26 fix: real balance (free read). The saved number only moved on this job's own paid calls: 3,787 saved, 3,576 real
const lastLeft = liveLeft ?? Number(file.data.credits_left);
const daysLeft = (() => { const d = etNow(); return new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate() - d.getDate() + 1; })();
// cap = what today already used + an even share of what's left (credits_left is read after today's earlier calls).
const LINK_CAP = env.LINK_CAP ? Number(env.LINK_CAP) : (Number.isFinite(lastLeft) ? Math.max(4, Math.min(150, Math.floor((lastLeft + (linkLog0[etDay0] || 0) - CREDIT_FLOOR) / daysLeft / 3))) : 12);
let creditsLeft = Number.isFinite(lastLeft) ? lastLeft : null;
const OA_SPORT = { EPL: 'soccer_epl', NCAAB: 'basketball_ncaab', NBA: 'basketball_nba', WNBA: 'basketball_wnba', NFL: 'americanfootball_nfl', NCAAF: 'americanfootball_ncaaf', NHL: 'icehockey_nhl', MLB: 'baseball_mlb' };
const OA_MK = { m: 'h2h', s: 'spreads', t: 'totals', x: 'h2h' };
const linkLog = file.data.link_calls || {};
const remOf = (r) => { const h = r.headers.get('x-requests-remaining'); return h == null || h === '' ? NaN : Number(h); };
const etDay = ymd(etNow());
const keyOf2 = (id) => id.replace(/^evp?_/, '');
// ---------- BET picks: the ones worth real money (backtest Dec 10, 2026: 5%+ edge at early prices beat the close 61% of the time) ----------
// Three kinds, all checked live at DraftKings/FanDuel first (Fanatics only when both methods agree and its line can't have moved):
//   full  - both methods 5%+ (8-book consensus AND Pinnacle), Pinnacle's latest price still 3%+ at the live price   (1u)
//   pin   - Pinnacle-led: Pinnacle 5%+ at the live price, the other US books haven't moved yet (see PIN_LED_* below) (1u)
//   small - Pinnacle hasn't posted the game; consensus 5%+, DraftKings/FanDuel only                                 (½u)
// Game 10+ min out, no football (no historical data to test it). Each bet alerts once (alerted_at).
const NO_BET = new Set(['NFL', 'NCAAF']);
const groups = new Map();
for (const [p, T, kind] of [...picks.map((x) => [x, touched, 'c']), ...fresh.map((x) => [x, touched, 'c']), ...ppicks.map((x) => [x, ptouched, 'p']), ...freshP.map((x) => [x, ptouched, 'p'])]) {
  if (p.status !== 'OPEN') continue;
  const k = keyOf2(p.pick_id), g = groups.get(k) || {}; g[kind] = [p, T]; groups.set(k, g);
}
// Quiet overnight (midnight - 7:15 AM ET): picks are still logged, but nothing becomes a bet, no live checks (no credits), no texts.
// The 7:15 AM passes re-check every open pick live, so anything still good overnight alerts then.
const etHM = new Date().toLocaleString('en-US', { timeZone: 'America/New_York', hour: 'numeric', minute: '2-digit', hourCycle: 'h23' }).split(':').map(Number);
const QUIET = !LATE && etHM[0] * 60 + etHM[1] < 7 * 60 + 15;
if (QUIET) console.log('quiet hours: logging only, no bet signals or texts until 7:15 AM ET');
// Candidate bets -> sanity checks -> live check at the book -> alert. Blocked candidates are marked once (bet_block) and never retried.
const MAX_GAP = 2;   // backtest Dec 10: spreads/totals 1-2 pts off the other books' median = +6.1% ROI; >2 pts = -0.4% (mostly bad feed lines)
const lineGap = (c, q, p) => {
  if (p.mk !== 's' && p.mk !== 't') return 0;
  const sn = c && c.snapshot;
  if (sn && sn[p.book]) { const others = Object.entries(sn).filter(([b]) => b !== p.book).map(([, e]) => e[0]); if (others.length) return Math.abs(sn[p.book][0] - median(others)); }
  const pin = q && q.pin && (p.mk === 's' ? q.pin.s : q.pin.t);
  if (pin) { const own = p.mk === 's' ? (p.side === 'home' ? p.line : -p.line) : p.line; return Math.abs(own - pin[0]); }
  return 0;
};
const block = (g, why) => { const ts = new Date().toISOString(); for (const kind of ['c', 'p']) if (g[kind]) { Object.assign(g[kind][0], { bet_block: why, bet_block_at: ts }); g[kind][1].set(g[kind][0].pick_id, g[kind][0]); } console.log('  not a bet:', (g.c || g.p)[0].selection, '-', why); };
// Never both sides: once a game has a BET signal or a bet you ticked as placed, the other side of it is never signalled.
// Spreads, moneylines and 3-way share one side per game (home / away / draw); totals have their own (over / under).
let placedChecks = {};
if (!DRY) try { placedChecks = (await readFile('bet_checks.json')).data.checks || {}; } catch (e) { console.log('bet_checks read failed:', e.message); }
const gameKey = (x) => `${x.league}_${x.gid}` + (x.mk === 't' ? '_t' : '');
const taken = new Map();
const takeSide = (x) => { const gk = gameKey(x); if (!taken.has(gk)) taken.set(gk, new Set()); taken.get(gk).add(x.side); };
for (const x of [...picks, ...ppicks]) if (x.bet) takeSide(x);
for (const [ck, e] of Object.entries(placedChecks)) {
  const m = e && e.placed_at && ck.match(/^ev\|([A-Z0-9]+)_([^_]+)_(s|m|t|x)_(home|away|draw|over|under)$/);
  if (m) takeSide({ league: m[1], gid: m[2], mk: m[3], side: m[4] });
}
// Dec 23: a Morning totals bet (morning_ledger.json) also counts, so this scanner can never alert the other side of it. Nothing else here reads that file.
let morningBets = [], nightBets = [], earlyBets = [];
if (!DRY) try { morningBets = ((await readFile('morning_ledger.json')).data.picks || []).filter((m) => m.bet && m.status === 'OPEN' && (placedChecks['morning|' + m.id]?.placed_at || !placedChecks['morning|' + m.id]?.missing_at)); } catch (e) { /* no file yet */ }
if (!DRY) try { nightBets = ((await readFile('night_ledger.json')).data.picks || []).filter((m) => m.bet && m.status === 'OPEN' && (placedChecks['night|' + m.id]?.placed_at || !placedChecks['night|' + m.id]?.missing_at)); } catch (e) { /* no file yet */ }   // night-before totals, same guard
if (!DRY) try { earlyBets = ((await readFile('early_ledger.json')).data.picks || []).filter((m) => m.bet && m.status === 'OPEN' && (placedChecks['early|' + m.id]?.placed_at || !placedChecks['early|' + m.id]?.missing_at)); } catch (e) { /* no file yet */ }   // early totals (Dec 25), same guard
const mTok = (n) => new Set(String(n || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/&/g, ' and ').replace(/'/g, '').replace(/\b(state|saint)\b/g, 'st').replace(/[^a-z0-9 ]/g, ' ').split(/\s+/).filter(Boolean));
const mSame = (a, b) => { const A = mTok(a), B = mTok(b), n = [...A].filter((w) => B.has(w)).length; return n / Math.max(1, new Set([...A, ...B]).size) >= 0.5; };
const morningOther = (x) => x.league === 'NCAAB' && x.mk === 't' && [...morningBets, ...nightBets, ...earlyBets].some((m) => { if (m.side === x.side || Math.abs(new Date(m.commence_time) - new Date(x.commence_time)) > 3 * 3600e3) return false; const [aw, hm] = String(x.matchup || '').split(' @ '), h = x.home || hm, v = x.away || aw; return (mSame(m.home, h) && mSame(m.away, v)) || (mSame(m.home, v) && mSame(m.away, h)); });
const otherSideTaken = (x) => { const t = taken.get(gameKey(x)); return (!!t && [...t].some((sd) => sd !== x.side)) || morningOther(x); };
// PINNACLE-LED bets (added Dec 12, from the results so far): Pinnacle says 5%+ but the other US books haven't moved yet. That is the classic
// stale line. Of the Pinnacle picks graded so far, 5 of 6 beat the US books' closing line (avg +5%), and on Dec 12 the US books moved to
// Pinnacle's number on 20 of 22 such picks within hours. Extra guards because only one method agrees: DraftKings/FanDuel only (checked live,
// exact line), 5%+ against Pinnacle's latest price at the live price (15% max: bigger means bad data), Pinnacle's own line within 2 pts,
// Pinnacle limit $500+ (lower limits are early, soft lines).
const PIN_LED_ON = false, PIN_LED_MIN = 0.05, PIN_LED_MAX = 0.15, PIN_LED_GAP = 2, PIN_LED_LIMIT = 500;
const pinGap = (q) => {
  if (!q || !q.pin || (q.mk !== 's' && q.mk !== 't')) return 0;
  const e = q.pin[q.mk]; if (!e) return 99;
  const own = q.mk === 's' ? (q.side === 'home' ? Number(q.line) : -Number(q.line)) : Number(q.line);
  return Math.abs(own - e[0]);
};
let blocks = 0;
const cands = [];
for (const [k, g] of QUIET ? [] : groups) {
  const c = g.c?.[0], q = g.p?.[0], any = c || q;
  if (NO_BET.has(any.league) || new Date(any.commence_time).getTime() < now + 10 * 60e3) continue;
  if ((c && (c.alerted_at || c.bet_block)) || (q && (q.alerted_at || q.bet_block))) continue;
  // FULL: both methods agree on the same record (book and line).
  const opts = [];
  if (c && c.ev >= EV_MIN && c.pin_ev >= EV_MIN) opts.push({ p: c, cons: c.ev, pin: c.pin_ev, kind: 'full' });
  // Dec 18 (user-approved 25-alert rule): notify.json agree_alerts = 'paused' stops AGREE-rule alerts only (picks still logged + graded).
  else if (c && (NOTIFY.agree_alerts === 'totals' ? c.mk === 't' : NOTIFY.agree_alerts !== 'paused') && AGREE_LEAGUES.has(c.league) && c.ev >= AGREE_CONS && c.pin_ev >= AGREE_PIN) opts.push({ p: c, cons: c.ev, pin: c.pin_ev, kind: 'full' });
  if (q && q.cons_ev >= EV_MIN && q.ev >= EV_MIN) opts.push({ p: q, cons: q.cons_ev, pin: q.ev, kind: 'full' });
  // Pinnacle-led bets switched OFF Dec 12 after the history test (-5% ROI on 182 bets when the other US books disagreed); still logged as a test.
  if (PIN_LED_ON && !opts.length && q && q.ev >= EV_MIN && q.mk !== 'x' && Number(q.pin?.limit || 0) >= PIN_LED_LIMIT && pinGap(q) <= PIN_LED_GAP)
    opts.push({ p: q, cons: q.cons_ev, pin: q.ev, kind: 'pin' });
  // SMALL bets (half unit, added Dec 12): Pinnacle hasn't posted this game yet, so only the other-books method can price it.
  // The backtest tested exactly that method (+3.3% on college basketball at the open). Must be DraftKings/FanDuel so the line is checked live.
  // Dec 12 model study (26k historical picks): without Pinnacle, the other-books edge is real on moneylines and on spreads/totals where this
  // book's line is 1-2 pts off the others; on the same line (only the price differs) almost none of it held up. So small bets need that.
  const smallGap = c ? lineGap(c, null, c) : 0;
  // Dec 18 fix: 'not posted by Pinnacle' only means something when the Pinnacle feed worked this pass (an outage made every game look unposted)
  if (!opts.length && pinStats.games > 0 && c && pinSportOk.has(c.sport) && !q && c.pin_ev == null && c.pin_posted === false && c.ev >= EV_MIN && ['draftkings', 'fanduel'].includes(c.book)
      && (c.mk === 'm' || (smallGap >= 1 - 1e-9 && smallGap <= MAX_GAP + 1e-9)))
    opts.push({ p: c, cons: c.ev, pin: null, kind: 'small' });
  if (!opts.length) continue;
  opts.sort((a, b) => Math.min(b.cons, b.pin ?? b.cons) - Math.min(a.cons, a.pin ?? a.cons));
  const { p, cons, pin, kind } = opts[0];
  // Dec 20 (user-approved): college basketball spreads go to paper (logged and graded, never a BET or alert). +EV spreads went 21-27
  // (-16.5%) Dec 11-20 while totals went 49-24 (+28%). Set notify.json college_spreads to "live" to bring them back.
  if (p.league === 'NCAAB' && p.mk === 's' && NOTIFY.college_spreads !== 'live') { block(g, 'College spreads are paper-only for now (logged and graded, not a bet)'); blocks++; continue; }
  // Dec 22 (user-approved), pushed Dec 23: college basketball moneylines are paper-only on EVERY path (AGREE, both-methods 5%+, and small bets when Pinnacle has
  // not posted). agree_alerts only stopped the AGREE path. Still logged and graded. Set notify.json college_moneylines to "live" to bring them back.
  if (p.league === 'NCAAB' && p.mk === 'm' && NOTIFY.college_moneylines !== 'live') { block(g, 'College moneylines are paper-only for now (logged and graded, not a bet)'); blocks++; continue; }
  if (otherSideTaken(p)) { block(g, 'the other side of this game was already signalled or placed (never bet both sides)'); blocks++; continue; }
  // Dec 18 fix: never approve a bet on an old Pinnacle number (outage, or Pinnacle moved > 3 pts so the close stopped updating)
  if (kind !== 'small' && (!pinSeenGame.has(p.sport + String(p.gid)) || !(pinNow.has(p.pick_id) || fresh.includes(p) || freshP.includes(p)))) continue;   // re-checked on the next pass that sees Pinnacle (no bet_block note: it isn't a verdict)
  const pinP = p.pin_close_fair ?? (kind === 'small' ? p.fair_p : p === q ? q.fair_p : (pin + 1) / dec(p.price));
  if (pinP * dec(p.price) - 1 < (kind === 'pin' ? PIN_LED_MIN : AGREE_LEAGUES.has(p.league) ? AGREE_PIN : 0.03)) continue;            // Pinnacle has moved against it since
  // Dec 31 (user yes): a college total needs 4% (bet_rules.mjs). When none of his books reaches it in the free feed: no verdict and no paid check, looked at again next pass.
  if (needEdge(p, p.book, 0) > 0 && pinP * dec(p.price) - 1 < needEdge(p, p.book, 0)) {
    const sn = (c && c.snapshot) || {}, okAt = (b) => { const e = sn[b], o = e && Number(e[0]) === Number(p.line) ? e[p.side === 'over' ? 1 : 2] : null; return o != null && pinP * dec(o) - 1 >= needEdge(p, b, 0); };
    if (!['draftkings', 'fanduel', 'fanatics'].some(okAt)) { console.log('  college total under 4%, not a bet yet:', p.selection); continue; }
  }
  const gap = lineGap(c && c.snapshot ? c : q, q, p);
  if (gap > MAX_GAP + 1e-9) { block(g, `line ${gap} pts from the other books' median (books split or bad feed line; bets this far off had no edge in the backtest)`); blocks++; continue; }
  cands.push({ k, g, p, cons, pin, pinP, gap, kind });
}
// Live check (The Odds API): DraftKings, FanDuel and Fanatics' lines right now (Fanatics is in the paid feed; still 1 credit per sport+market).
// A bet goes to whichever of your books offers the exact line at the best price (DraftKings/FanDuel preferred within 1%: one-tap slip).
// Dec 13: a pick is never sent unchecked any more (Radford/VT Under 144 at Fanatics was a stale feed line).
let linkCalls = 0;
const live = new Map();   // key -> { byBook: {draftkings|fanduel: {price, link}}, proxyLine, eventLink } ; absent = could not check this pass
if (ODDS_KEY && !DRY && cands.length && NOTIFY.alerts !== 'paused') try {
  const oaCache = new Map();
  for (const { k, p } of cands) {
    if (!OA_SPORT[p.league]) continue;
    const ck = p.league + p.mk;
    if (!oaCache.has(ck)) {
      // Reuse a response from an earlier pass (passes are separate processes on the same runner) for 8 min, so retries don't burn the daily cap.
      const cf = `/tmp/oa_cache_${ck}.json`;
      try { const j = JSON.parse(await fs.promises.readFile(cf, 'utf8')); if (Date.now() - j.at < 3 * 60e3) { oaCache.set(ck, j.data);   /* Dec 18: 3 min for bet decisions (was 8) */ console.log(`odds api live check ${ck}: reused (${Math.round((Date.now() - j.at) / 1000)}s old)`); } } catch (e) {}
    }
    if (!oaCache.has(ck)) {
      if ((linkLog[etDay] || 0) >= LINK_CAP) { console.log(`live-check cap reached for today (${LINK_CAP})`); break; }
      if (creditsLeft != null && creditsLeft < CREDIT_FLOOR) { console.log('odds api credits below floor, no live checks'); break; }
      const u = `https://api.the-odds-api.com/v4/sports/${OA_SPORT[p.league]}/odds/?apiKey=${encodeURIComponent(ODDS_KEY)}&markets=${OA_MK[p.mk]}&bookmakers=draftkings,fanduel,fanatics&oddsFormat=american&includeLinks=true&includeSids=true`;
      try {
        const r = await fetch(u); const left = remOf(r);
        linkLog[etDay] = (linkLog[etDay] || 0) + 1; linkCalls++;
        if (Number.isFinite(left)) creditsLeft = left;
        oaCache.set(ck, r.ok ? await r.json() : null);
        console.log(`odds api live check ${ck}: HTTP ${r.status}, credits left ${left}, ${linkLog[etDay]}/${LINK_CAP} today`);
        if (oaCache.get(ck)) try { await fs.promises.writeFile(`/tmp/oa_cache_${ck}.json`, JSON.stringify({ at: Date.now(), data: oaCache.get(ck) })); } catch (e) {}
      } catch (e) { oaCache.set(ck, null); }
    }
    const games = oaCache.get(ck); if (!games) continue;
    const t = new Date(p.commence_time).getTime();
    // The odds feed spells teams differently ("Arkansas St", "St. Thomas (MN)"): match loosely, and accept one team + same start time.
    const H = p.home || p.matchup.split(' @ ')[1], A = p.away || p.matchup.split(' @ ')[0];
    const near = games.filter((x) => Math.abs(new Date(x.commence_time).getTime() - t) < 12 * 3600e3);
    // Dec 18 fix: closest start first (doubleheaders), and accept the Odds API listing home/away the other way round (neutral sites)
    near.sort((x, y) => Math.abs(new Date(x.commence_time).getTime() - t) - Math.abs(new Date(y.commence_time).getTime() - t));
    let ogSw = false;
    let og = near.find((x) => oaHit(x.home_team, H) && oaHit(x.away_team, A));
    if (!og) { og = near.find((x) => oaHit(x.home_team, A) && oaHit(x.away_team, H)); ogSw = !!og; }
    if (!og) og = ((l) => l.length === 1 ? l[0] : null)(near.filter((x) => Math.abs(new Date(x.commence_time).getTime() - t) <= 20 * 60e3 && (oaHit(x.home_team, H) || oaHit(x.away_team, A))));
    if (!og) { console.log('  live check: game not found in odds feed:', p.matchup); live.set(k, { missing: true, byBook: {}, proxyLine: null }); continue; }
    const team = (p.side === 'home') !== ogSw ? og.home_team : og.away_team;
    const byBook = {}, pts = [];
    let eventLink = null;
    for (const bk of og.bookmakers || []) {
      const mkt = (bk.markets || []).find((m) => m.key === OA_MK[p.mk]); if (!mkt) continue;
      for (const o of mkt.outcomes || []) if (p.mk === 't' ? o.name.toLowerCase() === p.side : o.name === team) pts.push(Number(o.point));
      const out = (mkt.outcomes || []).find((o) => p.mk === 't' ? o.name.toLowerCase() === p.side && Number(o.point) === Number(p.line)
        : p.mk === 's' ? o.name === team && Number(o.point) === Number(p.line) : o.name === team);
      if (out && ['draftkings', 'fanduel', 'fanatics'].includes(bk.key)) byBook[bk.key] = { price: out.price, link: out.link || null };
      if (bk.key === p.book) eventLink = mkt.link || bk.link || null;
    }
    const proxyLine = pts.length ? pts.sort((a, b) => a - b)[Math.floor(pts.length / 2)] : null;
    live.set(k, { byBook, proxyLine, eventLink });
  }
} catch (e) { console.log('live check error:', e.message); }
// Dec 22 (user: no credits, but keep giving men's college totals): with the Odds API off, a college total may alert on THIS pass's free feed price at FanDuel/DraftKings
// (Dec 16-21 paid checks: FanDuel totals really offered 25 of 34, DraftKings 4 of 8, Fanatics 0 of 18). Marked verified:false; the app says to bet only if the line is there.
// OddsPapi free plan (250 requests/month, resets on the 1st): FanDuel's own current college lines + game page + slip link. 1 request per call, cached 6 min, max 8/day.
let papiFD = null;
if (NOTIFY.odds_api === 'off' && NOTIFY.free_totals === 'on' && !DRY && env.ODDSPAPI_KEY && cands.some((c) => c.p.league === 'NCAAB' && c.p.mk === 't')) try {
  const cf = '/tmp/papi_fd.json', pk = 'p' + etDay; let j = null; try { j = JSON.parse(fs.readFileSync(cf, 'utf8')); } catch (e) {}
  if (!(j && Date.now() - j.at < 6 * 60e3) && (linkLog[pk] || 0) < 8) {
    const PB = 'https://api.oddspapi.io/v4', pq = async (q) => { await sleep(2100); const r = await fetch(`${PB}${q}&apiKey=${encodeURIComponent(env.ODDSPAPI_KEY)}`, { signal: AbortSignal.timeout(30000) }); if (!r.ok) throw new Error('OddsPapi HTTP ' + r.status); return r.json(); };
    linkLog[pk] = (linkLog[pk] || 0) + 1;
    const O = await pq('/odds-by-tournaments?bookmaker=fanduel&tournamentIds=648'), MM = await pq('/markets?sportId=11'), PP = await pq('/participants?sportId=11');
    const T = {}; for (const m of MM.data || MM) if (m.period === 'result' && !m.playerProp && m.marketType === 'totals' && /^Over Under \(incl/.test(m.marketName)) T[m.marketId] = [m.handicap, String(m.outcomes[0].outcomeId), String(m.outcomes[1].outcomeId)];
    j = { at: Date.now(), g: (O.data || O).map((f) => { const b = f.bookmakerOdds?.fanduel || {}, t = {}; for (const [id, m] of Object.entries(b.markets || {})) if (T[id] && m.marketActive !== false) { const [L, o, u] = T[id], q = (x) => { const y = m.outcomes?.[x]?.players?.['0']; return y && y.active && y.priceAmerican ? [Number(y.priceAmerican), y.betslip || null, y.mainLine] : null; }; t[L] = { over: q(o), under: q(u) }; } return { a: String(PP[f.participant1Id] || ''), b: String(PP[f.participant2Id] || ''), s: f.startTime, u: b.suspended ? null : b.fixturePath, t }; }) };
    fs.writeFileSync(cf, JSON.stringify(j)); console.log(`OddsPapi FanDuel college lines: ${j.g.length} games, ${linkLog[pk]}/8 today`);
  }
  if (j && Date.now() - j.at < 6 * 60e3) papiFD = j.g;
} catch (e) { console.log('OddsPapi:', String(e.message).slice(0, 80)); }
if (NOTIFY.odds_api === 'off' && NOTIFY.free_totals === 'on' && !DRY) for (const { k, p } of cands) {
  if (p.league !== 'NCAAB' || p.mk !== 't') continue;
  try {
    const feed = await anGames(p.sport, p.sbr_day), [h, a] = teamsOf(p); let G = feed.get(p.gid);
    if (!G) G = [...feed.values()].find((g) => Math.abs(new Date(g.start) - new Date(p.commence_time)) < 3 * 3600e3 && ((nameHit(h, g.hn) && nameHit(a, g.an)) || (nameHit(h, g.an) && nameHit(a, g.hn))));
    const byBook = {}; if (G) for (const b of ['fanduel', 'draftkings']) { const t = G.books[b]?.t; if (t && Number(t[0]) === Number(p.line)) byBook[b] = { price: t[p.side === 'over' ? 1 : 2], link: null }; }
    let eventLink = null, checked = false;
    if (papiFD) { const nr = papiFD.filter((x) => Math.abs(new Date(x.s) - new Date(p.commence_time)) < 20 * 60e3 && (nameHit(h, [x.a, x.b]) || nameHit(a, [x.a, x.b])));   // spelling differs ("Saint Josephs"): one team + same start, unique
      const f = papiFD.find((x) => Math.abs(new Date(x.s) - new Date(p.commence_time)) < 3 * 3600e3 && ((nameHit(h, [x.a]) && nameHit(a, [x.b])) || (nameHit(h, [x.b]) && nameHit(a, [x.a])))) || (nr.length === 1 ? nr[0] : null);
      if (f) { eventLink = f.u || null; const q = f.t[p.line]?.[p.side]; if (q) { byBook.fanduel = { price: q[0], link: null }; checked = true; } else delete byBook.fanduel; } }   // FanDuel's own current line decides
    live.set(k, Object.keys(byBook).length ? { byBook, proxyLine: null, eventLink, free: true, checked: checked ? 'fanduel' : null } : { missing: true, byBook: {}, proxyLine: null });
  } catch (e) { console.log('free total check:', e.message); }
}
// Test books: check each new test pick was really on the board at that book, as a real bet would be (1 credit per sport+market, reused 8 min).
if (ODDS_KEY && !DRY && freshT.length && NOTIFY.alerts !== 'paused') try {
  const tc = new Map();
  for (const p of freshT) {
    if (!OA_SPORT[p.league]) continue;
    const ck = 'T' + p.league + p.mk;
    if (!tc.has(ck)) {
      try { const j = JSON.parse(await fs.promises.readFile(`/tmp/oa_cache_${ck}.json`, 'utf8')); if (Date.now() - j.at < 8 * 60e3) tc.set(ck, j.data); } catch (e) {}
    }
    if (!tc.has(ck)) {
      if ((linkLog[etDay] || 0) >= LINK_CAP || (creditsLeft != null && creditsLeft < PAPER_FLOOR)) { console.log('test books: no live-check budget left'); break; }
      const r = await fetch(`https://api.the-odds-api.com/v4/sports/${OA_SPORT[p.league]}/odds/?apiKey=${encodeURIComponent(ODDS_KEY)}&markets=${OA_MK[p.mk]}&bookmakers=williamhill_us,betrivers&oddsFormat=american`);
      const left = remOf(r); linkLog[etDay] = (linkLog[etDay] || 0) + 1; linkCalls++; if (Number.isFinite(left)) creditsLeft = left;
      tc.set(ck, r.ok ? await r.json() : null);
      if (tc.get(ck)) try { await fs.promises.writeFile(`/tmp/oa_cache_${ck}.json`, JSON.stringify({ at: Date.now(), data: tc.get(ck) })); } catch (e) {}
    }
    const games = tc.get(ck); if (!games) continue;
    const t = new Date(p.commence_time).getTime(), near = games.filter((x) => Math.abs(new Date(x.commence_time).getTime() - t) < 12 * 3600e3);
    const og = near.find((x) => oaHit(x.home_team, p.home) && oaHit(x.away_team, p.away))
      || ((l) => l.length === 1 ? l[0] : null)(near.filter((x) => Math.abs(new Date(x.commence_time).getTime() - t) <= 20 * 60e3 && (oaHit(x.home_team, p.home) || oaHit(x.away_team, p.away))));
    if (!og) { p.verified = null; p.verify_note = 'game not in the odds feed'; continue; }
    const team = p.side === 'home' ? og.home_team : og.away_team;
    const mkt = (og.bookmakers || []).find((b) => b.key === p.oa_key)?.markets?.find((m) => m.key === OA_MK[p.mk]);
    const out = mkt && (mkt.outcomes || []).find((o) => p.mk === 't' ? o.name.toLowerCase() === p.side && Number(o.point) === Number(p.line)
      : p.mk === 's' ? o.name === team && Number(o.point) === Number(p.line) : o.name === team);
    p.verified = !!out;
    if (out) {
      const pf = (p.pin_ev + 1) / dec(p.price);
      p.live_price = out.price; p.live_pin_ev = Number((pf * dec(out.price) - 1).toFixed(4));
      p.counted = p.live_pin_ev >= AGREE_PIN;   // would have been a real bet
    } else { p.counted = false; p.verify_note = `${p.book_name} did not offer this line when checked`; }
  }
  console.log(`test books: ${freshT.length} new, ${freshT.filter((p) => p.counted).length} would have been bets`);
} catch (e) { console.log('test books check error:', e.message); }
// Availability sample (approved by the user Dec 14; logging only, never changes alerts): was a logged SHADOW price really on the board?
// Reuses the 8-min live-check cache for free; otherwise at most SAMPLE_CAP extra calls (1 credit each) per ET day. Fields: avail, avail_price, avail_at.
const SAMPLE_CAP = Number(env.SAMPLE_CAP || 6), SAMPLE_PER_RUN = Number(env.SAMPLE_PER_RUN || 8);
if (ODDS_KEY && !DRY && (fresh.length || freshP.length)) try {
  const sk = 's' + etDay; let checked = 0;
  for (const p of [...freshP, ...fresh]) {
    if (checked >= SAMPLE_PER_RUN) break;
    if (!OA_SPORT[p.league] || !['draftkings', 'fanduel', 'fanatics'].includes(p.book) || p.mk === 'x') continue;
    const ck = p.league + p.mk; let games = null;
    try { const j = JSON.parse(await fs.promises.readFile(`/tmp/oa_cache_${ck}.json`, 'utf8')); if (Date.now() - j.at < 8 * 60e3) games = j.data; } catch (e) {}
    if (!games) {
      if ((linkLog[sk] || 0) >= SAMPLE_CAP || (creditsLeft != null && creditsLeft < PAPER_FLOOR)) continue;
      const r = await fetch(`https://api.the-odds-api.com/v4/sports/${OA_SPORT[p.league]}/odds/?apiKey=${encodeURIComponent(ODDS_KEY)}&markets=${OA_MK[p.mk]}&bookmakers=draftkings,fanduel,fanatics&oddsFormat=american&includeLinks=true&includeSids=true`);
      const left = remOf(r); linkLog[sk] = (linkLog[sk] || 0) + 1; linkCalls++; if (Number.isFinite(left)) creditsLeft = left;
      games = r.ok ? await r.json() : null;
      if (games) try { await fs.promises.writeFile(`/tmp/oa_cache_${ck}.json`, JSON.stringify({ at: Date.now(), data: games })); } catch (e) {}
    }
    if (!games) continue;
    checked++;
    const H = p.home || p.matchup.split(' @ ')[1], A = p.away || p.matchup.split(' @ ')[0], t = new Date(p.commence_time).getTime();
    const near = games.filter((x) => Math.abs(new Date(x.commence_time).getTime() - t) < 12 * 3600e3);
    const og = near.find((x) => oaHit(x.home_team, H) && oaHit(x.away_team, A));
    p.avail_at = new Date().toISOString();
    if (!og) { p.avail = null; p.avail_note = 'game not in the odds feed'; continue; }
    const team = p.side === 'home' ? og.home_team : og.away_team;
    const mkt = (og.bookmakers || []).find((b) => b.key === p.book)?.markets?.find((m) => m.key === OA_MK[p.mk]);
    const out = mkt && (mkt.outcomes || []).find((o) => p.mk === 't' ? o.name.toLowerCase() === p.side && Number(o.point) === Number(p.line)
      : p.mk === 's' ? o.name === team && Number(o.point) === Number(p.line) : o.name === team);
    p.avail = !!out && out.price >= p.price; if (out) p.avail_price = out.price; else p.avail_note = 'line not offered when checked';
  }
  if (checked) console.log(`availability sample: ${checked} shadow picks checked, ${[...freshP, ...fresh].filter((p) => p.avail).length} really available; extra calls today ${linkLog[sk] || 0}/${SAMPLE_CAP}`);
} catch (e) { console.log('availability sample error (scan unaffected):', e.message); }
// Sizing (approved Dec 13): flat 1u (½u small) until 300 real bets are graded, then quarter-Kelly on notify.json bankroll_u (default 100u),
// from the live edge vs Pinnacle, rounded to ½u ($5 steps: natural-looking stakes, per the advantage-betting compendium's account-longevity advice),
// between ½u and 2u, and at most 10u staked per ET day (then ½u). Quarter-Kelly cut the simulated drawdown from 23% to 10%.
const KELLY_AFTER = Number(NOTIFY.kelly_after || 300), BANK_U = Number(NOTIFY.bankroll_u || 100), ML_CAP = Number(NOTIFY.college_ml_cap || 300);
const DAY_CAP_U = Number(NOTIFY.day_cap_u || 10);
const etDayOf = (t) => ymd(new Date(new Date(t).toLocaleString('en-US', { timeZone: 'America/New_York' })));
let dayStaked = (() => { const s = new Map(); for (const x of [...picks, ...ppicks]) if (x.bet && x.alerted_at && etDayOf(x.alerted_at) === etDay && Number.isFinite(Number(x.stake_u))) s.set(keyOf2(x.pick_id), Number(x.stake_u)); return [...s.values()].reduce((a, b) => a + b, 0); })();   // Dec 25 fix: each bet once. Most bets are in one ledger only, so halving the sum counted half of what was staked
const gradedBets = (() => { const s = new Set(); for (const x of [...picks, ...ppicks]) if (x.bet && ['WIN', 'LOSS', 'PUSH'].includes(x.status)) s.add(`${x.commence_time}|${x.selection}`); return s.size; })();
function stakeFor(kind, priceAm, pinP) {
  const flat = kind === 'small' || Number(priceAm) >= 120 ? 0.5 : 1;   // Dec 29 (user: "I want $30 to be the standard bet. Adjust other bet sizes from there"): $30 is about half-Kelly at -110 with a 3% edge; the same edge at +120 or longer is worth about $22 or less, so half a bet
  if (gradedBets < KELLY_AFTER || !(pinP > 0)) return { u: flat, sizing: 'flat' };
  const d = dec(priceAm), f = Math.max(0, (pinP * d - 1) / (d - 1));
  let u = Math.min(2, Math.max(0.5, Math.round(0.25 * f * BANK_U * (kind === 'small' ? 0.5 : 1) * 2) / 2));
  if (dayStaked + u > DAY_CAP_U) u = 0.5;
  dayStaked += u;
  return { u, sizing: 'kelly' };
}
const betList = [];
for (const { k, g, p, cons, pin, pinP, gap, kind } of cands) {
  const lv = live.get(k);
  if (otherSideTaken(p)) { block(g, 'the other side of this game was signalled this pass (never bet both sides)'); blocks++; continue; }
  if (!lv || lv.missing) { console.log('  waiting for live check:', p.selection); continue; }   // retry next pass
  const need = kind === 'pin' ? PIN_LED_MIN : AGREE_LEAGUES.has(p.league) ? AGREE_PIN : 0.03;
  const pool = Object.entries(lv.byBook).map(([b, x]) => ({ b, price: x.price, link: x.link, ev: pinP * dec(x.price) - 1 })).sort((a, b) => b.ev - a.ev);
  const okAt = (x) => x.ev >= needEdge(p, x.b, need); let pick = pool.find(okAt) || null; 
  if (lv.checked) { const fd = pool.find((x) => x.b === lv.checked && okAt(x)); if (fd) pick = fd; }   // the book whose own line was just checked goes first
  const verified = !lv.free || (!!pick && pick.b === lv.checked);
  if (!pick && lv.free) continue;   // feed price no longer good enough: look again next pass, no verdict
  if (pick && pick.b === 'fanatics') { const alt = pool.find((x) => x.b !== 'fanatics' && okAt(x) && x.ev >= pick.ev - 0.01); if (alt) pick = alt; }   // one-tap slip
  if (!pick) {
    const own = lv.byBook[p.book];
    const low = pool.find((x) => x.ev >= need);
    block(g, low ? `edge is ${(100 * low.ev).toFixed(1)}% at the live price; college totals need 4%+` : own ? `${p.book_name} price is now ${own.price > 0 ? '+' : ''}${own.price}; edge gone`
      : `${p.book_name} does not offer ${p.selection} right now (feed line was stale or gone)` + (lv.proxyLine != null && Number(lv.proxyLine) !== Number(p.line) ? `; your books are at ${lv.proxyLine}` : ''));
    blocks++; continue;
  }
  // Longshot cap (approved Dec 13): college moneylines of +400 and longer lost 22-57% at the close over 20,000 games.
  if (p.league === 'NCAAB' && p.mk === 'm' && Number(pick.price) > ML_CAP) { block(g, `college moneyline longer than +${ML_CAP} (longshot cap)`); blocks++; continue; }
  if (kind === 'pin' && pick.ev > PIN_LED_MAX) { block(g, `edge ${(100 * pick.ev).toFixed(1)}% vs Pinnacle is too big to trust (likely a bad line)`); blocks++; continue; }
  const ts = new Date().toISOString(), st = stakeFor(kind, pick.price, pinP); if (st.sizing === 'flat' && st.u === 1 && bigBet({ league: p.league, mk: p.mk, kind, verified, edge: pick.ev })) Object.assign(st, { u: BIG_U, sizing: 'big edge' }); else if (totalStake(p, st.u) !== st.u) Object.assign(st, { u: totalStake(p, st.u), sizing: 'totals half' });   // Dec 31 (user): bet more on a big edge (bet_rules.mjs)
  const stake = st.u, ids = [];
  // Dec 26 fix (user: the Fanatics button was blank): keep the price and slip link of EVERY one of his books from this same live check, not only the chosen one. Display only.
  const books3 = lv.free ? null : Object.fromEntries(Object.entries(lv.byBook).map(([b, y]) => [b, { price: y.price, line: p.line ?? null, link: y.link || null }]));
  for (const r of ['c', 'p']) if (g[r]) {
    const x = g[r][0];
    if (Number(x.line) !== Number(p.line) && x.mk !== 'm' && x.mk !== 'x') { Object.assign(x, { alerted_at: ts, bet_elsewhere: pick.b }); g[r][1].set(x.pick_id, x); continue; }
    if (x.book !== pick.b) Object.assign(x, { logged_book: x.book, logged_price: x.price, book: pick.b, book_name: MINE[pick.b], price: pick.price });
    Object.assign(x, { alerted_at: ts, bet: true, both_agree: kind === 'full', bet_kind: kind, stake_u: stake, sizing: st.sizing, verified, line_gap: gap, edge_at_alert: Number(pick.ev.toFixed(4)) });
    if (pick.link) { x.slip_link = pick.link; x.slip_price = pick.price; } else { x.slip_price = pick.price; /* Dec 25 fix: unchecked bets kept the old logged price on the card and in grading */ if (lv.eventLink && pick.b === 'fanduel') x.event_link = lv.eventLink; }
    if (books3) Object.assign(x, { books3, books3_at: ts });
    g[r][1].set(x.pick_id, x); ids.push(x.pick_id);
  }
  betList.push({ ...p, stake_u: stake, sizing: st.sizing, book: pick.b, book_name: MINE[pick.b], price: pick.price, ev: pick.ev, cons_ev: cons, pin_ev: pin, verified, slip_link: pick.link, books3, bet_kind: kind, both_agree: kind === 'full', ids, ts });
  takeSide(p);
}
// Edge gone before you bet: one "skip it" text per bet, only if you haven't ticked "I placed this bet". The bet stays logged and graded at its signal price.
const skipList = [];
for (const [k, g] of QUIET ? [] : groups) {
  const recs = ['c', 'p'].map((kind) => g[kind]).filter((x) => x && x[0].bet);
  if (!recs.length || recs.some(([x]) => x.skip_alerted_at)) continue;
  const x = (recs.find(([r]) => r.pin_close_fair != null) || recs[0])[0];   // Dec 25 fix: the copy Pinnacle has priced
  const farBad = recs.some(([r]) => pinFarBad.has(r.pick_id));
  if (new Date(x.commence_time).getTime() <= now || (x.pin_close_fair == null && !farBad)) continue;
  if ((placedChecks['ev|' + k] || {}).placed_at) continue;
  const edgeNow = farBad ? -0.1 : x.pin_close_fair * dec(x.slip_price || x.price) - 1;
  if (edgeNow >= 0.01) continue;
  const ts = new Date().toISOString();
  for (const [r, T] of recs) { Object.assign(r, { skip_alerted_at: ts, edge_now: Number(edgeNow.toFixed(4)) }); T.set(r.pick_id, r); }
  skipList.push(x); console.log(`  edge gone: ${x.selection} (now ${(100 * edgeNow).toFixed(1)}%) -> skip text`);
}
// Alerts go out right after the decisions and before any ledger saves or Kalshi lookups, so a slow or cancelled run can't leave a bet marked alerted with no text sent.
// ---------- phone alerts (ntfy). Opens the book's app on that league; YOU place (or skip) the bet. ----------
const LEAGUE_URL = {
  draftkings: { EPL: 'leagues/soccer/england---premier-league', NCAAB: 'leagues/basketball/ncaab', NBA: 'leagues/basketball/nba', WNBA: 'leagues/basketball/wnba', NFL: 'leagues/football/nfl', NCAAF: 'leagues/football/ncaaf', NHL: 'leagues/hockey/nhl', MLB: 'leagues/baseball/mlb' },
  fanduel: { EPL: 'navigation/epl', NCAAB: 'navigation/ncaab', NBA: 'navigation/nba', WNBA: 'navigation/wnba', NFL: 'navigation/nfl', NCAAF: 'navigation/ncaaf', NHL: 'navigation/nhl', MLB: 'navigation/mlb' },
};
const bookUrl = (b, lg) => b === 'draftkings' ? `https://sportsbook.draftkings.com/${LEAGUE_URL.draftkings[lg] || ''}` : b === 'fanduel' ? `https://sportsbook.fanduel.com/${LEAGUE_URL.fanduel[lg] || ''}` : 'https://fanatics.onelink.me/5kut/katbw37x';
const am = (o) => (o > 0 ? '+' : '') + o;
const dedupe = (map) => { for (const b of betList) if (b.ids.some((id) => map.get(id)?.alerted_at && map.get(id).alerted_at !== b.ts)) { b.dup = true; console.log('  already alerted by another run:', b.selection); } };
// Dec 18 fix: check the CURRENT ledgers right before texting. The 'already alerted by another run' check used to run only inside the save
// retries, i.e. after the text was sent, so overlapping runs (Scan now + the loop) could both text the same bet.
// Dec 21 fix: a local note of delivered alerts (same runner), so a pass whose ledger saves all failed can't send the same bet twice.
const SENT_F = '/tmp/ev_sent_alerts.json'; let sentLocal = {}; try { sentLocal = JSON.parse(fs.readFileSync(SENT_F, 'utf8')); } catch (e) { /* none yet */ }
if (!DRY) for (const b of betList) if (sentLocal[keyOf2(b.pick_id)]) { b.dup = true; console.log('  already sent from this runner:', b.selection); }
if (NTFY && !DRY && betList.length) try {
  const [f1, f2] = await Promise.all([readFile(), readFile(PFILE)]);
  dedupe(new Map([...(f1.data.picks || []), ...(f2.data.picks || [])].map((p) => [p.pick_id, p])));
} catch (e) { console.log('pre-alert dedupe read failed:', e.message); }
let alertChanged = false;
if (NTFY && !DRY && NOTIFY.alerts !== 'paused') {
  const keyOf = (id) => id.replace(/^evp?_/, '');
  // Dec 21 fix: a push that fails (expired phone subscription, install error, network) used to be logged as 'alert sent' and never retried.
  // Now the bet's rows get alert_failed; later passes re-send while the game is 10+ min away and the edge is still there, and the app shows a warning.
  const retry = new Map();
  for (const x of [...picks, ...ppicks]) {
    if (!x.alert_failed || !x.bet || x.status !== 'OPEN' || new Date(x.commence_time).getTime() < now + 10 * 60e3 || (x.alert_tries || 0) >= 30) continue;
    const kk = keyOf(x.pick_id); if ((placedChecks['ev|' + kk] || {}).placed_at || x.skip_alerted_at) continue;
    if (x.pin_close_fair != null && x.pin_close_fair * dec(x.slip_price || x.price) - 1 < 0.01) continue;
    if (!retry.has(kk)) retry.set(kk, { ...x, price: x.slip_price || x.price, ids: [], retry: true }); retry.get(kk).ids.push(x.pick_id);
  }
  for (const p of [...betList.filter((b) => !b.dup), ...retry.values()]) {           // BET picks only, once each
    const both = true;
    const pinEv = p.pin_ev, consEv = p.cons_ev;
    const fairOdds = p.fair_p >= 0.5 ? -Math.round(100 * p.fair_p / (1 - p.fair_p)) : Math.round(100 * (1 - p.fair_p) / p.fair_p);
    const start = new Date(p.commence_time).toLocaleString('en-US', { timeZone: 'America/New_York', weekday: 'short', hour: 'numeric', minute: '2-digit' });
    const body = [
      `${p.matchup} (${p.league}), ${start} ET`,
      `${p.book_name} ${am(p.price)} | fair ${am(fairOdds)} (${p.fair_src === 'pinnacle' ? 'Pinnacle' : '8-book consensus'})`,
      `Est. edge: Pinnacle ${pinEv == null ? 'n/a' : (100 * pinEv).toFixed(1) + '%'}, consensus ${consEv == null ? 'n/a' : (100 * consEv).toFixed(1) + '%'}${both ? ' (both agree)' : ''}`,
      `Stake: ${p.stake_u}u (${p.sizing === 'kelly' ? 'quarter-Kelly' : p.sizing === 'big edge' ? 'bigger bet: big edge' : p.sizing === 'totals half' ? 'college totals: half bets until they beat the close' : 'flat until 300 graded bets'})`,
      p.slip_link ? `Tap to open ${p.book_name} with this bet in your slip.` : `Tap to open ${p.book_name}.`,
      `Real edge is usually ~1/3 of the estimate. Check the price in the app first. Nothing is bet unless you place it.`,
    ].join('\n');
    const appPick = { s: p.selection, g: p.matchup, l: p.league, t: p.commence_time, p: p.price, b: p.book, f: p.fair_p, e: Number((100 * p.ev).toFixed(1)), sm: p.bet_kind === 'small' ? 1 : 0, su: p.stake_u,
      u: p.slip_link || p.event_link || bookUrl(p.book, p.league), k: keyOf(p.pick_id), ln: p.line, a: p.books3 ? Object.entries(p.books3).filter(([b]) => b !== p.book).map(([b, y]) => [b, y.price, y.line, y.link]) : Object.entries(p.alt || {}).map(([b, y]) => [b, y.price, y.line]), x3: p.books3 ? 1 : 0 };   // Dec 18: alt line sent so the app can say 'at +29.5'
    const appUrl = NOTIFY.app_click || (NOTIFY.app_url || 'https://random228967.github.io/Cbb-/') + '#nupick=' + Buffer.from(JSON.stringify(appPick)).toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
    const click = NOTIFY.open === 'sportsbook' ? (p.slip_link || p.event_link || bookUrl(p.book, p.league)) : appUrl;
    // Discreet (default): reads like a short text, no teams, books, odds, money words or emoji.
    const timeOnly = new Date(p.commence_time).toLocaleString('en-US', { timeZone: 'America/New_York', hour: 'numeric', minute: '2-digit' });
    const discreet = NOTIFY.style !== 'detailed';
    const headers = discreet
      ? { Title: NOTIFY.title || 'Message', Priority: 'high', Click: click, Actions: `view, Open, ${click}` }   // Dec 18: 'high' = time-sensitive on iPhone (not held by Focus / Scheduled Summary); text stays discreet
      : { Title: `Bet? ${p.selection} ${am(p.price)} @ ${p.book_name}`, Tags: 'moneybag', Priority: (both || p.both_agree) ? 'high' : 'default', Click: click,
          Actions: p.slip_link ? `view, Make bet (opens bet slip), ${p.slip_link}` : `view, Open ${p.book_name}, ${p.event_link || bookUrl(p.book, p.league)}` };
    const sentAt = new Date().toLocaleTimeString('en-US', { timeZone: 'America/New_York', hour: 'numeric', minute: '2-digit' });   // Dec 18: shows if the phone got it late
    const text = discreet ? (p.bet_kind === 'small' || Number(p.stake_u) === 0.5 ? `Got a ½ bet for ${timeOnly} (sent ${sentAt}). Tap to see it.` : p.sizing === 'big edge' ? `Got a bigger one (${p.stake_u}u) for ${timeOnly} (sent ${sentAt}). Tap to see it.` : `Got one for ${timeOnly} (sent ${sentAt}). Tap to see it.`) : body;   // Dec 18: say '½ bet' (user request)
    try {
      if (NOTIFY.ntfy !== 'off') await fetch(`https://ntfy.sh/${NTFY}`, { method: 'POST', body: text, headers });   // Dec 20: ntfy off, app web-push only
    } catch (e) { console.log('ntfy failed', e.message); }
    const pr = await pushSend({ title: NOTIFY.title || 'Message', body: text, url: appUrl }), delivered = /sent [1-9]/.test(pr);
    console.log(delivered ? 'alert sent:' : '::error::ALERT NOT DELIVERED:', p.selection, '|', pr); alertChanged = true;
    if (delivered) { sentLocal[keyOf2(p.pick_id)] = Date.now(); try { fs.writeFileSync(SENT_F, JSON.stringify(sentLocal)); } catch (e) { /* best effort */ } }
    for (const id of p.ids || []) for (const T of [touched, ptouched]) { const x = T.get(id) || (T === touched ? picks : ppicks).find((y) => y.pick_id === id) || null; if (!x) continue; if (delivered) { delete x.alert_failed; delete x.alert_tries; } else { x.alert_failed = pr.slice(0, 80); x.alert_tries = (x.alert_tries || 0) + 1; } T.set(id, x); }
  }
}

if (NTFY && !DRY && NOTIFY.alerts !== 'paused') for (const x of skipList) {
  const timeOnly = new Date(x.commence_time).toLocaleString('en-US', { timeZone: 'America/New_York', hour: 'numeric', minute: '2-digit' });
  const click = NOTIFY.app_click || NOTIFY.app_url || 'https://random228967.github.io/Cbb-/';
  try {
    if (NOTIFY.ntfy !== 'off') await fetch(`https://ntfy.sh/${NTFY}`, { method: 'POST', body: `Skip the ${timeOnly}. Tap to see it.`, headers: { Title: NOTIFY.title || 'Message', Priority: 'high', Click: click } });
    console.log('skip text sent:', x.selection, '|', await pushSend({ title: NOTIFY.title || 'Message', body: `Skip the ${timeOnly}. Tap to see it.`, url: click }));
  } catch (e) { console.log('skip text failed', e.message); }
}

if (betList.length) console.log('BET picks:', betList.map((p) => `${p.selection} @ ${p.book_name} ${p.price} [${p.bet_kind}]` + ' (checked live)').join('; '));
for (const d of Object.keys(linkLog)) if (d.replace(/^s/, '') < addDays(etDay, -14)) delete linkLog[d];   // Dec 18: 's'-prefixed sample keys were never pruned

try {
  const kalStats = { picks: 0, matched: 0 };
  for (const p of [...fresh, ...freshP, ...freshX]) {
    if (p.mk !== 'm' && p.mk !== 'x') continue; kalStats.picks++;
    const q = kalFor(await kalEvents(p.sport), p);
    if (q != null) { p.kal_p = Number(q.toFixed(4)); p.kal_ev = Number((q * dec(p.price) - 1).toFixed(4)); kalStats.matched++; }
  }
  for (const [, list] of openBy) for (const [op, T] of list) {
    if ((op.mk !== 'm' && op.mk !== 'x') || !op.commence_time) continue;
    const mins = (new Date(op.commence_time).getTime() - now) / 60e3;
    if (mins <= 0 || (!FULL && mins > 25)) continue;                 // close: refreshed every pass in the last 25 min
    const q = kalFor(await kalEvents(op.sport), op);
    if (q != null && q !== op.kal_close_p) { op.kal_close_p = Number(q.toFixed(4)); op.kal_close_at = new Date().toISOString(); T.set(op.pick_id, op); if (mins < 20) urgent = true; }
  }
  if (kalStats.picks) console.log(`kalshi: matched ${kalStats.matched}/${kalStats.picks} new moneyline picks/passes`);
} catch (e) { console.log('kalshi annotate error (scan unaffected):', e.message); }

log();
if (env.DEBUG) { near.sort((a, b) => parseFloat(b.split('EV ')[1]) - parseFloat(a.split('EV ')[1])); console.log('top candidates:\n  ' + near.slice(0, 15).join('\n  ')); console.log('candidates evaluated:', near.length); }
function log() {
  console.log(`ev: scanned ${JSON.stringify(scanned)} | ${fresh.length} consensus picks, ${freshP.length} Pinnacle picks | ${graded} graded`);
  console.log(`pinnacle: feed ${pinStats.ok ? 'ok' : 'FAILED'}, matched ${pinStats.matched}/${pinStats.games} games` + (pinStats.unmatched.length ? ` | unmatched e.g. ${pinStats.unmatched.join('; ')}` : ''));
  for (const p of freshP) console.log(`  [PIN ${p.league}] ${p.selection} @ ${p.book_name} ${p.price > 0 ? '+' : ''}${p.price} | EV ${(100 * p.ev).toFixed(1)}% (consensus says ${p.cons_ev == null ? 'n/a' : (100 * p.cons_ev).toFixed(1) + '%'})`);
  for (const p of fresh) console.log(`  [${p.league}] ${p.selection} @ ${p.book_name} ${p.price > 0 ? '+' : ''}${p.price} | fair ${p.fair_odds > 0 ? '+' : ''}${p.fair_odds} | EV ${(100 * p.ev).toFixed(1)}% | ${p.books_n} books`);
}

// ---------- save ----------
// Another run (the Scan now button) may have alerted the same bet a moment ago: if the fresh file already has it, don't text twice.
if (alertChanged || fresh.length || urgent || linkCalls || blocks || betList.length || skipList.length || bowlVoids || (FULL && touched.size) || !file.sha) {
  for (let attempt = 0; attempt < 4; attempt++) {
    const cur = attempt === 0 ? file : await readFile();
    const map = new Map((cur.data.picks || []).map((p) => [p.pick_id, p]));
    if (attempt) dedupe(map);
    mergeTouched(map, 'ev', touched);
    for (const p of fresh) if (!map.has(p.pick_id)) map.set(p.pick_id, p);
    const out = { schema: 'cbb_ev_ledger_v1', picks: [...map.values()], last_run: new Date().toISOString(), ev_min: EV_MIN, scanned, logged: fresh.length, graded, link_calls: linkLog, credits_left: creditsLeft ?? cur.data.credits_left ?? null };
    const r = await writeFile(out, cur.sha, `+EV scan: +${fresh.length} picks, ${graded} graded`);
    if (r.ok) { console.log('saved'); break; }
    if (r.status !== 409 && r.status !== 422 && r.status < 500) { console.error(`::error::PUT ${FILE} HTTP ${r.status} (other ledgers still saved)`); break; }   // Dec 18: was a throw that skipped the other ledgers
    if (attempt === 3) console.error(`::error::${FILE} not saved after 4 attempts (conflicts)`);
    await sleep(1500);
  }
} else console.log('nothing to save');
if (alertChanged || freshP.length || urgent || blocks || betList.length || skipList.length || bowlVoids || (FULL && ptouched.size) || !pfile.sha) {
  for (let attempt = 0; attempt < 4; attempt++) {
    const cur = attempt === 0 ? pfile : await readFile(PFILE);
    const map = new Map((cur.data.picks || []).map((p) => [p.pick_id, p]));
    if (attempt) dedupe(map);
    mergeTouched(map, 'pin', ptouched);
    for (const p of freshP) if (!map.has(p.pick_id)) map.set(p.pick_id, p);
    const out = { schema: 'cbb_ev_pin_ledger_v1', picks: [...map.values()], last_run: new Date().toISOString(), ev_min: EV_MIN, pinnacle: { ok: pinStats.ok, matched: pinStats.matched, games: pinStats.games } };
    const r = await writeFile(out, cur.sha, `Pinnacle EV: +${freshP.length} picks`, PFILE);
    if (r.ok) { console.log('saved pin'); break; }
    if (r.status !== 409 && r.status !== 422 && r.status < 500) { console.error(`::error::PUT ${PFILE} HTTP ${r.status} (other ledgers still saved)`); break; }   // Dec 18: was a throw that skipped the other ledgers
    if (attempt === 3) console.error(`::error::${PFILE} not saved after 4 attempts (conflicts)`);
    await sleep(1500);
  }
}

if (freshX.length || bowlVoids || (FULL && xtouched.size) || urgent || !xfile.sha) {
  for (let attempt = 0; attempt < 4; attempt++) {
    const cur = attempt === 0 ? xfile : await readFile(XFILE);
    const map = new Map((cur.data.picks || []).map((p) => [p.pick_id, p]));
    mergeTouched(map, 'pass', xtouched);
    for (const p of freshX) if (!map.has(p.pick_id)) map.set(p.pick_id, p);
    const out = { schema: 'cbb_ev_pass_ledger_v1', note: 'Bets the scanner reviewed and passed on (est. edge between PASS_MIN and EV_MIN). Graded for comparison only; never alerted.', picks: [...map.values()], last_run: new Date().toISOString(), pass_min: PASS_MIN, ev_min: EV_MIN };
    const r = await writeFile(out, cur.sha, `Passes: +${freshX.length}`, XFILE);
    if (r.ok) { console.log(`saved ${freshX.length} passes`); break; }
    if (r.status !== 409 && r.status !== 422 && r.status < 500) { console.error(`::error::PUT ${XFILE} HTTP ${r.status} (other ledgers still saved)`); break; }   // Dec 18: was a throw that skipped the other ledgers
    if (attempt === 3) console.error(`::error::${XFILE} not saved after 4 attempts (conflicts)`);
    await sleep(1500);
  }
}

if (freshT.length || (FULL && ttouched.size) || urgent || !tfile.sha) {
  for (let attempt = 0; attempt < 4; attempt++) {
    const cur = attempt === 0 ? tfile : await readFile(TFILE);
    const map = new Map((cur.data.picks || []).map((p) => [p.pick_id, p]));
    mergeTouched(map, 'tb', ttouched);
    for (const p of freshT) if (!map.has(p.pick_id)) map.set(p.pick_id, p);
    const out = { schema: 'cbb_ev_testbooks_v1', note: 'TEST: AGREE-rule prices at Caesars and BetRivers (books you do not have yet). Logged, checked live and graded; never alerted.', picks: [...map.values()], last_run: new Date().toISOString() };
    const r = await writeFile(out, cur.sha, `Test books: +${freshT.length}`, TFILE);
    if (r.ok) { console.log(`saved ${freshT.length} test-book picks`); break; }
    if (r.status !== 409 && r.status !== 422 && r.status < 500) { console.error(`::error::PUT ${TFILE} HTTP ${r.status} (other ledgers still saved)`); break; }   // Dec 18: was a throw that skipped the other ledgers
    if (attempt === 3) console.error(`::error::${TFILE} not saved after 4 attempts (conflicts)`);
    await sleep(1500);
  }
}


// ---------- Pinnacle line archive (odds-data branch): opening = first seen, closing = last seen before start ----------
// Pinnacle publishes no history, so this builds our own. One file per game date (ET): pinnacle/YYYY/MM/DD.json
if (!DRY && pinArchive.length) {
  try {
    const AB = env.ARCHIVE_BRANCH || 'odds-data';
    const etDate = (t) => new Date(new Date(t).toLocaleString('en-US', { timeZone: 'America/New_York' }));
    const pathFor = (t) => { const d = etDate(t); return `pinnacle/${d.getFullYear()}/${String(d.getMonth() + 1).padStart(2, '0')}/${String(d.getDate()).padStart(2, '0')}.json`; };
    const nowIso = new Date().toISOString(), nowMs = Date.now();
    const byFile = new Map();
    for (const g of pinArchive) { if (!g.start || new Date(g.start).getTime() <= nowMs) continue; const f = pathFor(g.start); (byFile.get(f) || byFile.set(f, []).get(f)).push(g); }
    for (const [path, list] of byFile) {
      const soon = list.some((g) => new Date(g.start).getTime() - nowMs < 20 * 60e3);
      if (!FULL && !soon) continue;                       // fast passes only refresh games about to start (sharpest closing line)
      for (let attempt = 0; attempt < 3; attempt++) {
        const r0 = await fetch(`https://api.github.com/repos/${REPO}/contents/${path}?ref=${AB}`, { headers: gh });
        let sha = null, data = { schema: 'pinnacle_lines_v1', note: 'Pinnacle pre-game lines from its public site. m=[home,away] moneyline, s=[home spread,home price,away price], t=[total,over,under], x=[home,draw,away]; lim = max stake.', games: {} };
        if (r0.ok) { const j = await r0.json(); sha = j.sha; let raw = j.content ? Buffer.from(j.content, 'base64').toString('utf8') : ''; if (!raw && j.download_url) raw = await (await fetch(j.download_url, { headers: gh })).text(); if (raw) data = JSON.parse(raw); }
        else if (r0.status !== 404) throw new Error('archive read HTTP ' + r0.status);
        let changed = false;
        const same = (a, b) => JSON.stringify([a.m, a.s, a.t, a.x]) === JSON.stringify([b.m, b.s, b.t, b.x]);
        for (const g of list) {
          const snap = { at: nowIso, m: g.m || null, s: g.s || null, t: g.t || null, x: g.x || null, lim: g.lim || {} };
          const e = data.games[g.id];
          if (!e) { data.games[g.id] = { lg: g.lg, home: g.home, away: g.away, start: g.start, open: snap, close: snap, n: 1 }; changed = true; continue; }
          // Dec 21 fix: a market Pinnacle briefly suspends must not erase its last real line (59 closes were lost this way)
          if (e.start === g.start && e.close) for (const k of ['m', 's', 't', 'x']) if (!snap[k] && e.close[k]) { snap[k] = e.close[k]; if (snap.lim[k] == null && e.close.lim?.[k] != null) snap.lim = { ...snap.lim, [k]: e.close.lim[k] }; }
          if (e.start !== g.start || !e.close || !same(e.close, snap)) { e.start = g.start; e.close = snap; e.n = (e.n || 0) + 1; changed = true; }
        }
        if (!changed) break;
        const body = { message: `Pinnacle lines ${path.slice(9, 19)} (${list.length} games)`, branch: AB, content: Buffer.from(JSON.stringify(data)).toString('base64') };
        if (sha) body.sha = sha;
        const w = await fetch(`https://api.github.com/repos/${REPO}/contents/${path}`, { method: 'PUT', headers: gh, body: JSON.stringify(body) });
        if (w.ok) { console.log(`archived ${list.length} Pinnacle games -> ${AB}:${path}`); break; }
        if (w.status !== 409 && w.status !== 422) throw new Error('archive write HTTP ' + w.status);
        await sleep(1200);
      }
    }
  } catch (e) { console.log('pinnacle archive error (scan unaffected):', e.message); }
}

// ---------- heartbeat (odds-data branch): proves every pass ran, even when nothing changed ----------
// Ledgers are only rewritten when a pick changes, so their last_run can look stale; the app reads this file instead.
if (!DRY) {
  try {
    const AB = env.ARCHIVE_BRANCH || 'odds-data', path = 'status/ev_scan.json';
    for (let attempt = 0; attempt < 3; attempt++) {
      const r0 = await fetch(`https://api.github.com/repos/${REPO}/contents/${path}?ref=${AB}`, { headers: gh });
      const sha = r0.ok ? (await r0.json()).sha : null;
      const hb = { last_run: new Date().toISOString(), full: !!FULL, scanned, logged: fresh.length + freshP.length, passes: freshX.length, run_id: env.GITHUB_RUN_ID || null };
      const body = { message: 'scanner heartbeat', branch: AB, content: Buffer.from(JSON.stringify(hb)).toString('base64') };
      if (sha) body.sha = sha;
      const w = await fetch(`https://api.github.com/repos/${REPO}/contents/${path}`, { method: 'PUT', headers: gh, body: JSON.stringify(body) });
      if (w.ok) break;
      if (w.status !== 409 && w.status !== 422) throw new Error('heartbeat HTTP ' + w.status);
      await sleep(800);
    }
  } catch (e) { console.log('heartbeat error (scan unaffected):', e.message); }
}

// Dec 30 (user request): lines he ticked "Line wasn't there" are looked at again every pass (auto/line_back.mjs). Last on purpose: an error there can't touch the scan.
if (!DRY) try { await (await import('./line_back.mjs')).main({ ev: picks, pin: ppicks }); } catch (e) { console.log('line back error (scan unaffected):', String(e.message).slice(0, 160)); }
// Jan 2 2027 (his yes): one reminder about 4 minutes after a bet alert he has not ticked, only if the price is still there (auto/remind.mjs).
if (!DRY) try { await (await import('./remind.mjs')).main({ ev: picks, pin: ppicks }); } catch (e) { console.log('reminder error (scan unaffected):', String(e.message).slice(0, 160)); }
