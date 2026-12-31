// ARGON v7.4.0 (user request, Dec 22 2026): the uploaded "Men's College Basketball Betting Methodology", run as written, in its own tab.
// Separate from every other scanner: own ledger, own alerts, own record. Never places a bet. 0 Odds API credits (free feeds only).
// RULES v2 (his instructions file, Dec 29 2026; PAPER ONLY; do not change without the user's yes): blend = 0.40 fair + 0.60 model; fair = multiplicative devig;
// EV = blend x decimal - 1, times (1 - push rate) on whole-number lines; a pick needs EV over 4.0%. Games with a 20+ spread are skipped; totals are skipped at 16.5+;
// moneylines beyond -400/+400 are skipped; one play per game (highest EV). Half-Kelly on $100, $25 a day, $15 in wave 1 (9:30 AM ET), rest in wave 2 (3:00 PM ET),
// all stakes scaled down together to fit, nearest $0.10. Every pick carries the worst price that still clears. v1 picks (3.0/4.6 point edge) keep their own record.
// SHARP = Pinnacle no-vig (multiplicative), averaged with Kalshi on moneylines; the other US books' median (multiplicative) when Pinnacle has not posted.
// MODEL = plain average of every projection available for the game: Dimers (its own spread / total / moneyline chances), ESPN BPI (margin and win chance,
// no totals) and MacFax adjusted offense/defense/tempo. Dimers plus at least one other is required, or the game is not a pick. BartTorvik blocks automated reading and
// KenPom is paid, so neither is used. Injuries: Dimers says it counts player availability; the others do not. Missing regulars and news are flags.
// v2 (Dec 22, user: "recreate it as closely as you can"). v1 used MacFax alone and too tight a scoring spread; its four picks are marked old.
// ISOLATED (user, Dec 22): reads and writes only argon_* files (plus notify.json for the alert switch and push keys). No other scanner reads them.
// Measured, not in the document: results land around the closing line with sd 11.1 (margin) and 16.6 (total), 16,999 games 2023-26 (spread under 20).
// Chosen here: home court 3.0 for MacFax; MacFax totals shifted to the slate's median market total; one side pick and one total per game.
// Past check: these rules on 226 graded picks from that engine (Nov 29 - Dec 12) went 111-115, -5.9%.
// MODE=auto decides by the ET clock. Helpers between the marks are copied unchanged from auto/ev_scan.mjs.
import fs from 'node:fs';
import { pushSend } from './push_lib.mjs';
import { balance } from './credits.mjs';
const W_SHARP = 0.40, W_MODEL = 0.60, EV_FLOOR = 0.04, V1_FLOOR = 0.030, CHALK = 20, TOTAL_CHALK = 16.5, ML_MAX = 400, PAPER_FLOOR = 3000, BANK = 100, DAY_CAP = 25, W1_CAP = 15;
const HCA = 3.0, SD_M = 11.1, SD_T = 16.6, MIN_SRC = 2, SLOPE = { s: 0.033, t: 0.026 }, MAXD = 3, SPORT = 'ncaa-basketball';
const FILE = 'argon_ledger.json', RFILE = 'argon_ratings.json', CFILE = 'argon_sources.json', NOW = Number(process.env.NOW_MS) || Date.now();
// ===== helpers from ev_scan.mjs =====
const UA = { 'user-agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36', accept: 'text/html' };
// Prefer DraftKings/FanDuel over Fanatics when they have the same line within 1% of the edge (their feed prices are more reliable; Fanatics slip links do exist, Dec 18).
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const imp = (o) => (o < 0 ? -o / (-o + 100) : 100 / (o + 100));
const dec = (o) => (o > 0 ? 1 + o / 100 : 1 + 100 / -o);
const median = (a) => { const s = [...a].sort((x, y) => x - y), n = s.length; return n % 2 ? s[(n - 1) / 2] : (s[n / 2 - 1] + s[n / 2]) / 2; };
const okP = (p) => Number.isFinite(p) && Math.abs(p) >= 100 && Math.abs(p) <= 2000;
const feedFail = new Set();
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
    try { const r = await fetch(`https://api.actionnetwork.com/web/v2/scoreboard/${lg}?period=game&bookIds=${AN_PREF.join(',')}&date=${day}`, { headers: { ...UA, accept: 'application/json' } }); if (r.ok) j = await r.json(); } catch (e) { /* retry */ }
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
const PIN = 'https://guest.api.arcadia.pinnacle.com/0.1';
const PIN_HDR = { 'user-agent': UA['user-agent'], accept: 'application/json', origin: 'https://www.pinnacle.com', referer: 'https://www.pinnacle.com/' };
const PIN_LEAGUE = { 'english-premier-league': [29, 'England - Premier League'], 'ncaa-basketball': [4, 'NCAA'], 'nba-basketball': [4, 'NBA'], 'wnba-basketball': [4, 'WNBA'], 'nfl-football': [15, 'NFL'], 'college-football': [15, 'NCAA'], 'nhl-hockey': [19, 'NHL'], 'mlb-baseball': [3, 'MLB'] };
const pinStats = { ok: true, games: 0, matched: 0, unmatched: [] };
const pinArchive = [];   // every Pinnacle pre-game line seen this pass (archived to the odds-data branch below)
async function pinJson(u) { try { const r = await fetch(u, { headers: PIN_HDR }); if (!r.ok) return null; return await r.json(); } catch (e) { return null; } }
const pinLeagues = {};
// returns [{home, away, start, m:[hp,ap], s:[homeLine,hp,ap], t:[total,op,up], lim:{m,s,t}}]
async function pinGames(sport) {
  const L = PIN_LEAGUE[sport]; if (!L) return [];
  // Dec 14 fix (status only): a failed league list (e.g. Pinnacle's 503 "maintenance") used to leave the feed reported as 'ok' with 0 games.
  if (!pinLeagues[L[0]]) { const j = await pinJson(`${PIN}/sports/${L[0]}/leagues?all=false`); if (!j) pinStats.ok = false; pinLeagues[L[0]] = j || []; }
  const lg = pinLeagues[L[0]].find((x) => x.name === L[1]); if (!lg) return [];
  const [mus, mks] = await Promise.all([pinJson(`${PIN}/leagues/${lg.id}/matchups`), pinJson(`${PIN}/leagues/${lg.id}/markets/straight`)]);
  if (!mus || !mks) { pinStats.ok = false; return []; }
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
const effD = (from, to) => { const d = to - from, lo = Math.min(from, to), hi = Math.max(from, to); const ov = Math.max(0, Math.min(hi, 0.5) - Math.max(lo, -0.5)); return Math.sign(d) * (Math.abs(d) - ov); };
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


// ===== end helpers =====
const read = (f, d) => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch (e) { return d; } };
const J = async (u, h = UA) => { for (let i = 0; i < 2; i++) { try { const r = await fetch(u, { headers: h, signal: AbortSignal.timeout(20000) }); if (r.ok) return await r.json(); if (r.status === 404) return null; } catch (e) {} await sleep(1000); } return null; };
const T = async (u) => { try { const r = await fetch(u, { headers: UA, signal: AbortSignal.timeout(20000) }); return r.ok ? await r.text() : ''; } catch (e) { return ''; } };
const et = (t) => { const p = Object.fromEntries(new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(new Date(t)).map((x) => [x.type, x.value])); return { day: p.year + p.month + p.day, min: Number(p.hour) * 60 + Number(p.minute) }; };
const fair = (a, b) => { const p = imp(a), q = imp(b); return p / (p + q); };   // multiplicative devig
// Push rate by closing spread (whole points) and by total, from 40,826 games 2019-2026 (odds-data sbr/). Only whole-number lines can push.
const SPREAD_PUSH = [0, .0167, .045, .0411, .0351, .0434, .0344, .0478, .0333, .0261, .0259, .039, .0409, .0427, .0557, .0378, .0263, .0294, .0519, .0192];
const pushRate = (mk, L) => mk === 'm' || !Number.isInteger(L) ? 0 : mk === 's' ? (SPREAD_PUSH[Math.abs(L)] ?? null) : L < 130 ? .0289 : L < 140 ? .0207 : L < 150 ? .0276 : L < 160 ? .0269 : .0138;
const evOf = (p, price, pp) => (1 - pp) * (p * dec(price) - 1);   // p = chance of winning when it is not a push
const r4 = (x) => Number(x.toFixed(4)), amS = (o) => (o > 0 ? '+' : '') + o;
const Phi = (z) => { const t = 1 / (1 + 0.2316419 * Math.abs(z)), d = 0.3989423 * Math.exp(-z * z / 2), p = d * t * (0.3193815 + t * (-0.3565638 + t * (1.781478 + t * (-1.821256 + t * 1.330274)))); return z > 0 ? 1 - p : p; };
const power = (a, b) => { const p = imp(a), q = imp(b); if (p + q <= 1.00001) return p / (p + q); let lo = 1, hi = 16; for (let i = 0; i < 50; i++) { const m = (lo + hi) / 2; if (p ** m + q ** m > 1) lo = m; else hi = m; } return p ** lo; };
const led = read(FILE, { schema: 'argon_v1', note: 'ARGON v7.4.0 picks. The app never places a bet.', picks: [], days: {} });
const NOTIFY = read('auto/notify.json', {});
const out = [];
// ---------- ratings ----------
const RAL = { 'uconn': 'connecticut', 'ole miss': 'mississippi', 'pitt': 'pittsburgh', 'umass': 'massachusetts', 'uic': 'illinois chicago', 'miami': 'miami fl', 'north carolina st': 'nc st', 'university at albany': 'albany', 'app st': 'appalachian st', 'omaha': 'nebraska omaha',
  'siu edwardsville': 'siue', 'southern illinois edwardsville': 'siue', 'cs northridge': 'csun', 'cs bakersfield': 'cal st bakersfield', 'cs fullerton': 'cal st fullerton', 'cs sacramento': 'sacramento st', 'long island': 'liu', 'ul monroe': 'louisiana monroe', 'florida international': 'fiu', 'florida intl': 'fiu',
  'north carolina wilmington': 'unc wilmington', 'north carolina greensboro': 'unc greensboro', 'north carolina asheville': 'unc asheville', 'south carolina upstate': 'usc upstate', 'loyola maryland': 'loyola maryland', 'loyola chicago': 'loyola chicago', 'loyola (il)': 'loyola chicago', 'loyola il': 'loyola chicago',
  'texas am corpus christi': 'texas am corpus chris', 'texas am cc': 'texas am corpus chris', 'texas am commerce': 'east texas am', 'se louisiana': 'southeastern louisiana', 'southeast louisiana': 'southeastern louisiana', 'southeast missouri st': 'southeast missouri', 'detroit': 'detroit mercy', 'california baptist': 'cal baptist', 'iu indy': 'iu indy', 'college of charleston': 'charleston',
  'prairie view': 'prairie view am', 'grambling': 'grambling st', 'mcneese': 'mcneese st', 'nicholls st': 'nicholls', 'sam houston': 'sam houston st', 'citadel': 'the citadel', 'cal santa barbara': 'uc santa barbara', 'cal riverside': 'uc riverside', 'cal irvine': 'uc irvine', 'cal davis': 'uc davis', 'cal san diego': 'uc san diego',
  'new orleans': 'lsu new orleans', 'missouri kansas city': 'kansas city', 'pennsylvania': 'penn', 'utah valley st': 'utah valley', 'st francis pa': 'x', 'gardner-webb': 'gardner webb', 'texas rio grande valley': 'ut rio grande valley', 'texas arlington': 'ut arlington', 'texas el paso': 'utep', 'texas san antonio': 'utsa', 'central florida': 'ucf', 'southern california': 'usc', 'southern methodist': 'smu', 'brigham young': 'byu', 'nevada las vegas': 'unlv', 'virginia commonwealth': 'vcu', 'louisiana st': 'lsu', 'texas christian': 'tcu', 'alabama birmingham': 'uab', 'maryland baltimore': 'umbc', 'st thomas mn': 'st thomas', 'st thomas (mn)': 'st thomas', 'seattle u': 'seattle', 'queens university': 'queens', 'queens nc': 'queens', 'hawai i': 'hawaii', 'army west point': 'army', 'loyola marymount': 'loyola marymount', 'umass lowell': 'umass lowell', 'illinois chicago': 'illinois chicago', 'cal poly slo': 'cal poly', 'mt st marys': 'mount st marys' };
const rn = (x) => norm(x).replace(/\band\b/g, ' ').replace(/\s+/g, ' ').replace(/\ba m\b/g, 'am').trim();
let R = new Map(), avgE = 108, avgT = 68;
function setRatings(d) { R = new Map(Object.entries(d.teams).map(([k, v]) => [rn(k), v])); const a = [...R.values()]; avgE = a.reduce((s, v) => s + v[0] + v[1], 0) / (2 * a.length); avgT = a.reduce((s, v) => s + v[2], 0) / a.length; }
export function rating(full) {   // longest team name (or known short form) that starts the feed's full name
  const k = rn(full) + ' '; let b = null, n = 0;
  for (const key of R.keys()) if (key.length > n && k.startsWith(key + ' ')) { b = key; n = key.length; }
  for (const [a, to] of Object.entries(RAL)) { const q = rn(a); if (q.length > n && k.startsWith(q + ' ')) { b = to; n = q.length; } }
  return b && R.has(b) ? { key: b, v: R.get(b) } : null;
}
// MacFax ratings page, column layout (since about Dec 29 2026): {"teams":{"keys":[...],"columns":[[...],...]}} inside the page's script pieces. Returns [name, [adjO, adjD, tempo]]; empty when the page is for another season or does not add up.
export function ratingRows(raw, season, now = NOW) {
  let t = ''; for (const m of raw.matchAll(/self\.__next_f\.push\(\[1,("(?:[^"\\]|\\.)*")\]\)/gs)) try { t += JSON.parse(m[1]); } catch {}
  // Which season is shown: the old heading named it. Since Dec 31 2026 the page only says "Through Dec 29" and lists the seasons, so then: the current season must be ours AND that date must be within the last 14 days (either side of New Year).
  const named = new RegExp(`CBB(?:<!-- -->)? · ${season.replace('-', '[-\u2013]')}`).test(raw);
  const cur = (t.match(/"display_name":"([^"]+)","is_current":true/) || [])[1], thru = (t.match(/"children":"Through ([A-Z][a-z]{2,8} \d{1,2})"/) || [])[1], y = new Date(now).getUTCFullYear();
  const age = thru ? Math.min(...[y, y - 1].map((v) => (now - Date.parse(`${thru} ${v} UTC`)) / 864e5).filter((v) => v > -1)) : Infinity;
  if (!named && !(cur && cur.replace('\u2013', '-') === season && age <= 14)) return [];
  const i = t.indexOf('{"keys":["teamId","teamName"'); if (i < 0) return [];
  let d = 0, q = false, j = i; for (; j < t.length; j++) { const c = t[j]; if (q) { if (c === '\\') j++; else if (c === '"') q = false; } else if (c === '"') q = true; else if (c === '{' || c === '[') d++; else if ((c === '}' || c === ']') && !--d) break; }
  let o; try { o = JSON.parse(t.slice(i, j + 1)); } catch { return []; }
  const col = (k) => o.columns?.[o.keys.indexOf(k)], [n, a, b, c] = ['teamName', 'adjO', 'adjD', 'adjTempo'].map(col);
  if (![n, a, b, c].every((x) => Array.isArray(x) && x.length === n?.length)) return [];
  return n.map((x, k) => [x, [+a[k], +b[k], +c[k]]]);
}
async function refreshRatings() {
  const cur = read(RFILE, null); if (!cur) throw new Error('argon_ratings.json missing');
  const today = et(NOW).day, iso = `${today.slice(0, 4)}-${today.slice(4, 6)}-${today.slice(6)}`;
  if (cur.date !== iso && cur.tried !== iso + (et(NOW).min >= 900 ? 'b' : 'a') && !process.env.NO_RATINGS) {
    cur.tried = iso + (et(NOW).min >= 900 ? 'b' : 'a');
    const raw = await T('https://macfax.usu.edu/ncaa/ratings'), html = raw.replace(/\\"/g, '"').replace(/\\u0026/g, '&');
    const AL = { 'Miami (FL)': 'Miami FL', 'NC State': 'N.C. State', 'Miami (OH)': 'Miami OH', 'McNeese': 'McNeese St.', 'Western Mich.': 'Western Michigan', 'Eastern Mich.': 'Eastern Michigan', 'Cal St. Northridge': 'CSUN', 'UMKC': 'Kansas City', 'SIU Edwardsville': 'SIUE', 'Southeast Missouri St.': 'Southeast Missouri', 'Nicholls St.': 'Nicholls', 'New Orleans': 'LSU New Orleans' };
    const re = /\{"teamId":"[^"]+","teamName":"([^"]+)","teamNameAlt":\[[^\]]*\],"conference":"[^"]*".*?"season":"([^"]+)".*?"adjO":([\d.]+),"adjD":([\d.]+),"adjTempo":([\d.]+)/g;
    const y = Number(today.slice(0, 4)) - (Number(today.slice(4, 6)) < 7 ? 1 : 0), season = `${y}-${String(y + 1).slice(2)}`, fresh = {}; let m;
    while ((m = re.exec(html))) if (m[2] === season) fresh[AL[m[1]] || m[1]] = [+m[3], +m[4], +m[5]];
    if (!Object.keys(fresh).length) for (const [n, v] of ratingRows(raw, season)) fresh[AL[n] || n] = v;   // Dec 30 2026: the page now sends its table column by column
    const names = Object.keys(cur.teams), okv = Object.values(fresh).every((v) => v[0] > 80 && v[0] < 140 && v[1] > 85 && v[1] < 135 && v[2] > 58 && v[2] < 80);
    const rms = Math.sqrt(names.reduce((s, k) => s + ((fresh[k]?.[0] ?? 999) - cur.teams[k][0]) ** 2, 0) / names.length);
    if (Object.keys(fresh).length === names.length && names.every((k) => fresh[k]) && okv && rms <= 6) { cur.teams = fresh; cur.date = iso; delete cur.err; } else cur.err = `refresh failed ${iso}: ${Object.keys(fresh).length} teams read`;
    fs.writeFileSync(RFILE, JSON.stringify(cur)); console.log('ratings', cur.date, cur.err || 'ok');
  }
  setRatings(cur); return cur;
}
function project(h, a, neutral) {
  const poss = h[2] * a[2] / avgT, ph = h[0] * a[1] / avgE * poss / 100, pa = a[0] * h[1] / avgE * poss / 100;
  return { margin: ph - pa + (neutral ? 0 : HCA), total: ph + pa };
}
// ---------- sharp fair chance of the "home"/"over" side at line L ----------
function at(mk, e, L) {   // e = [price,price] (m) or [line, price, price]
  if (mk === 'm') return fair(e[0], e[1]);
  if (Math.abs(L - e[0]) > MAXD + 1e-9) return null;
  return fair(e[1], e[2]) + (mk === 's' ? SLOPE.s * effD(e[0], L) : -SLOPE.t * (L - e[0]));
}
function sharp(G, mk, L) {
  const p = G.pin && G.pin[mk] ? at(mk, G.pin[mk], L) : null;
  if (p != null) { if (mk === 'm' && G.kal != null) return { p: (p + G.kal) / 2, src: 'Pinnacle + Kalshi' }; return { p, src: 'Pinnacle' }; }
  const v = Object.entries(G.books).filter(([b, B]) => b !== 'draftkings' && B[mk]).map(([, B]) => at(mk, B[mk], L)).filter((x) => x != null);
  return v.length >= 4 ? { p: median(v), src: 'US books' } : null;
}
// Each projection's chance of the "home"/"over" side at line L.
function models(G, mk, L) {
  const o = {}, D = G.dim, B = G.bpi;
  if (D) {
    if (mk === 'm' && D.m != null) o.Dimers = D.m;
    else if (mk !== 'm') { const e = D[mk]; if (e && Math.abs(L - e[0]) <= MAXD + 1e-9) o.Dimers = e[1] + (mk === 's' ? SLOPE.s * effD(e[0], L) : -SLOPE.t * (L - e[0])); }
  }
  if (B && mk === 'm') o.BPI = B.win; else if (B && mk === 's') o.BPI = Phi((B.margin + L) / SD_M);
  if (G.proj) o.MacFax = mk === 'm' ? Phi(G.proj.margin / SD_M) : mk === 's' ? Phi((G.proj.margin + L) / SD_M) : Phi((G.proj.total + (G.off || 0) - L) / SD_T);
  for (const k of Object.keys(o)) o[k] = Math.min(0.99, Math.max(0.01, o[k]));
  return o;
}
// Dimers' public game page -> { m: home win chance, s: [home line, home cover chance], t: [total, over chance], score: [away, home] }
export function parseDimers(html, home, away) {
  const x = html.replace(/<script.*?<\/script>|<style.*?<\/style>|<svg.*?<\/svg>/gs, '').replace(/<!--.*?-->/gs, '').replace(/<[^>]+>/g, '|').replace(/&amp;/g, '&').replace(/&#39;|&#x27;|&apos;/g, "'").replace(/(\s*\|\s*)+/g, '|');
  const o = {}, P = (sec, n) => { const e = n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), m = sec.match(new RegExp(`\\|${e}\\|(\\d+(?:\\.\\d+)?)%\\|`)); return m ? Number(m[1]) / 100 : null; };
  const cut = (a, b) => { const i = x.indexOf(a); if (i < 0) return ''; const j = b ? x.indexOf(b, i) : -1; return x.slice(i, j < 0 ? i + 700 : j); };
  const S = cut('|Spread predictions and odds|', '|Over / Under predictions'), Tt = cut('|Over / Under predictions and odds|', '|Moneyline predictions'), M = cut('|Moneyline predictions and odds|');
  const hd = x.match(/\|([^|]+) ([+-]\d+(?:\.\d+)?|PK|EVEN)\|Spread\|Spread predictions/);
  if (hd && S) { const v = /PK|EVEN/.test(hd[2]) ? 0 : Number(hd[2]), h = P(S, home), a = P(S, away), L = hd[1] === home ? v : hd[1] === away ? -v : null; if (L != null && h != null && a != null && Math.abs(h + a - 1) < 0.02) o.s = [L, h / (h + a)]; }
  const tl = Tt.match(/\|Over (\d+(?:\.\d+)?)\|(\d+(?:\.\d+)?)%.*?\|Under (\d+(?:\.\d+)?)\|(\d+(?:\.\d+)?)%/); if (tl && tl[1] === tl[3] && Math.abs(Number(tl[2]) + Number(tl[4]) - 100) < 2) o.t = [Number(tl[1]), Number(tl[2]) / (Number(tl[2]) + Number(tl[4]))];
  const h = P(M, home), a = P(M, away); if (h != null && a != null && Math.abs(h + a - 1) < 0.02) o.m = h / (h + a);
  const sc = x.match(/\|Predicted score\|(\d+)\|:\|(\d+)\|/); if (sc) o.score = [Number(sc[1]), Number(sc[2])];
  return o.s || o.t || o.m != null ? o : null;
}
async function pool(list, n, fn) { const q = [...list]; await Promise.all(Array.from({ length: n }, async () => { while (q.length) { const x = q.shift(); try { await fn(x); } catch (e) { /* that source is simply missing for this game */ } } })); }
// Reads Dimers and BPI for these games into the cache (polite: only at the two waves and pre-tip checks, 3 pages at a time).
async function projections(games, C) {
  const html = await T('https://www.dimers.com/cbb/predictions'), ev = [];
  for (const m of html.matchAll(/<script type="application\/ld\+json"[^>]*>(.*?)<\/script>/gs)) { try { const w = (z) => { if (Array.isArray(z)) z.forEach(w); else if (z && typeof z === 'object') { if (z['@type'] === 'SportsEvent' && /\/cbb\/predictions\//.test(z.url || '') && z.homeTeam) ev.push({ home: z.homeTeam.name, away: z.awayTeam?.name, start: z.startDate, url: z.url, m: null, s: null }); Object.values(z).forEach(w); } }; w(JSON.parse(m[1])); } catch (e) { /* next block */ } }
  C.listed = ev.length;
  await pool(games, 3, async (g) => {
    const at_ = new Date(NOW).toISOString(), c = C.g[g.gid] = { at: at_ }, e = matchPin(g, ev);
    if (e) { const d = parseDimers(await T(e.url), e.swapped ? e.away : e.home, e.swapped ? e.home : e.away); if (d) { if (e.swapped) { if (d.s) d.s = [-d.s[0], 1 - d.s[1]]; if (d.m != null) d.m = 1 - d.m; if (d.score) d.score.reverse(); } c.dim = d; } }
    if (g.eid) { const j = await J(`https://sports.core.api.espn.com/v2/sports/basketball/leagues/mens-college-basketball/events/${g.eid}/competitions/${g.eid}/predictor`), st = Object.fromEntries((j?.homeTeam?.statistics || []).map((z) => [z.name, z.value])); const w = st.teampredwinpct ?? st.gameProjection; if (w > 0 && w < 100 && Number.isFinite(st.teampredmov)) c.bpi = { win: w / 100, margin: Math.abs(st.teampredmov) * (w >= 50 ? 1 : -1) }; }
  });
}
const label = (G, mk, side, line) => mk === 't' ? `${side === 'over' ? 'Over' : 'Under'} ${line}` : `${side === 'home' ? G.home : G.away}${mk === 'm' ? ' ML' : line === 0 ? ' PK' : ' ' + amS(line)}`;
const limitOf = (p, pp) => {   // worst American price that keeps EV over the floor
  const pw = p * (1 - pp), pl = (1 - p) * (1 - pp); if (!(pw > 0.01)) return null; const b = (EV_FLOOR + pl) / pw;
  return b >= 1 ? Math.ceil(100 * b + 1e-7) : -Math.ceil(100 / b - 1 - 1e-7) ;
};
// Dec 29 (user: check all 3 of his books and give a button). The price and line come from a live Odds API check of DraftKings, FanDuel and Fanatics
// (3 credits a call, at most 8 calls a day, never below the credit floor). Sharp price and model are unchanged. No live check: DraftKings from the free feed.
const BOOKS = ['draftkings', 'fanduel', 'fanatics'], LIVE_CAP = 8;
async function liveBooks(D) {   // -> [{ home, away, start, bk }] or null
  if (!process.env.ODDS_API_KEY || NOTIFY.odds_api === 'off' || (D.checks || 0) >= LIVE_CAP) return null;
  const left = await balance(); if (left != null && left - 3 < PAPER_FLOOR) return null;   // paper tests stop at 3,000
  try {
    const r = await fetch(`https://api.the-odds-api.com/v4/sports/basketball_ncaab/odds/?apiKey=${encodeURIComponent(process.env.ODDS_API_KEY)}&markets=h2h,spreads,totals&bookmakers=${BOOKS.join(',')}&oddsFormat=american&includeLinks=true`, { signal: AbortSignal.timeout(25000) });
    D.checks = (D.checks || 0) + 1; console.log('live check HTTP', r.status, 'credits left', r.headers.get('x-requests-remaining')); if (!r.ok) return null;
    return (await r.json()).map((g) => {
      const bk = {};
      for (const b of g.bookmakers || []) {
        if (!BOOKS.includes(b.key)) continue; const B = bk[b.key] = { link: {} };
        const get = (key, n1, n2) => { const m = (b.markets || []).find((x) => x.key === key), o = (n) => (m?.outcomes || []).find((x) => x.name === n), x = o(n1), y = o(n2); if (!x || !y) return null; return { x, y, l: [x.link || m.link || b.link || null, y.link || m.link || b.link || null] }; };
        const h = get('h2h', g.home_team, g.away_team); if (h) { B.m = [h.x.price, h.y.price]; B.link.m = h.l; }
        const s = get('spreads', g.home_team, g.away_team); if (s && Math.abs(s.x.point + s.y.point) < 1e-9) { B.s = [s.x.point, s.x.price, s.y.price]; B.link.s = s.l; }
        const t = get('totals', 'Over', 'Under'); if (t && t.x.point === t.y.point) { B.t = [t.x.point, t.x.price, t.y.price]; B.link.t = t.l; }
      }
      return { home: g.home_team, away: g.away_team, start: g.commence_time, bk };
    });
  } catch (e) { return null; }
}
function addLive(games, list) {   // put each game's live prices on g.live, turned round if the feeds disagree on home and away
  for (const g of games) {
    const e = matchPin(g, list); if (!e) continue;
    g.live = e.swapped ? Object.fromEntries(Object.entries(e.bk).map(([b, B]) => [b, { m: B.m && [B.m[1], B.m[0]], s: B.s && [-B.s[0], B.s[2], B.s[1]], t: B.t, link: { m: B.link.m && [B.link.m[1], B.link.m[0]], s: B.link.s && [B.link.s[1], B.link.s[0]], t: B.link.t } }])) : e.bk;
  }
}
const quotes = (g, mk, side) => BOOKS.map((b) => price1(g, mk, side, b)).filter(Boolean);
const best = (q) => [...q].sort((x, y) => (y.edge ?? -9) - (x.edge ?? -9))[0] || null;
const byBook = (q) => Object.fromEntries(q.map((o) => [o.book, { price: o.price, line: o.line, edge: o.edge ?? null, limit: o.limit ?? null, link: o.link }]));
function price1(G, mk, side, book = 'draftkings') {   // everything ARGON needs for one side at that book's line
  const bk = G.live ? G.live[book] : book !== 'fanatics' ? G.books[book] : null, e = bk?.[mk]; if (!e) return null;
  const A = side === 'home' || side === 'over', L = mk === 'm' ? null : e[0], price = mk === 'm' ? e[A ? 0 : 1] : e[A ? 1 : 2];
  const s = sharp(G, mk, L); if (!s) return null;
  const ps = Math.min(0.99, Math.max(0.01, A ? s.p : 1 - s.p)), line = mk === 'm' ? null : mk === 't' ? L : side === 'home' ? L : -L;
  const pp = pushRate(mk, mk === 'm' ? null : L); if (pp == null) return null;
  const o = { book, push: pp, link: bk.link?.[mk]?.[A ? 0 : 1] || null, mk, side, line, price, p_sharp: r4(ps), sharp_src: s.src, raw_ev: r4(evOf(ps, price, pp)), selection: label(G, mk, side, line) };
  const src = models(G, mk, L), v = Object.values(src); if (v.length) {
    const pH = v.reduce((a, b) => a + b, 0) / v.length, pm = A ? pH : 1 - pH, bl = W_SHARP * ps + W_MODEL * pm;
    o.src = Object.fromEntries(Object.entries(src).map(([k, x]) => [k, r4(A ? x : 1 - x)])); o.p_model = r4(pm); o.p_blend = r4(bl); o.implied = r4(imp(price));
    if (v.length >= MIN_SRC && src.Dimers != null && !(mk === 'm' && (price < -ML_MAX || price > ML_MAX))) { o.edge = r4(evOf(bl, price, pp)); o.pts = r4(bl - imp(price)); o.limit = limitOf(bl, pp); }   // edge = EV (v2)
  }
  return o;
}
const spreadSize = (G) => Math.max(0, ...[G.books.draftkings?.s?.[0], G.books.fanduel?.s?.[0], G.pin?.s?.[0], ...Object.values(G.live || {}).map((B) => B.s?.[0])].filter((x) => x != null).map(Math.abs));
const chalk = (G) => spreadSize(G) >= CHALK;
const half = (p, price) => { const b = dec(price) - 1; return Math.max(0, 0.5 * (b * p - (1 - p)) / b); };   // same as 0.5 x EV / (b x (1 - push))
// ---------- injuries and news: flags only ----------
const ESPN = 'https://site.api.espn.com/apis/site/v2/sports/basketball/mens-college-basketball';
async function missing(tid) {   // players averaging 20+ minutes who sat out the latest game(s)
  if (!tid) return []; const j = await J(`${ESPN}/teams/${tid}/schedule`);
  const ev = (j?.events || []).filter((e) => e.competitions?.[0]?.status?.type?.completed).map((e) => [e.date, e.id]).sort().slice(-6), seq = [];
  for (const [, id] of ev) {
    const got = {}; for (const t of (await J(`${ESPN}/summary?event=${id}`))?.boxscore?.players || []) if (String(t.team?.id) === String(tid)) for (const st of t.statistics || []) { const k = (st.labels || []).map((x) => String(x).toUpperCase()).indexOf('MIN'); for (const a of st.athletes || []) got[a.athlete?.displayName] = Number(a.stats?.[k < 0 ? 0 : k]) || 0; }
    if (Object.values(got).reduce((a, b) => a + b, 0) > 150) seq.push(got);
  }
  if (seq.length < 3) return []; const o = [];
  for (const n of new Set(seq.flatMap((s) => Object.keys(s)))) { const pl = seq.map((s) => s[n] || 0).filter((x) => x > 0); if (pl.length < 2) continue; const avg = pl.reduce((a, b) => a + b, 0) / pl.length; let out_ = 0; for (let i = seq.length - 1; i >= 0 && !(seq[i][n] > 0); i--) out_++; if (avg >= 20 && out_) o.push([n, Math.round(avg), out_]); }
  return o.sort((a, b) => b[1] - a[1]).slice(0, 4);
}
async function news(team) {
  const x = await T(`https://news.google.com/rss/search?q=${encodeURIComponent(`"${team}" men's basketball injury when:2d`)}&hl=en-US&gl=US&ceid=US:en`);
  const w = norm(team).split(' ')[0];
  return [...x.matchAll(/<item><title>(.*?)<\/title><link>(.*?)<\/link>.*?<pubDate>(.*?)<\/pubDate>/gs)].map((m) => ({ title: m[1].replace(/<!\[CDATA\[|\]\]>/g, '').replace(/&amp;/g, '&').replace(/&#39;|&apos;/g, "'").replace(/&quot;/g, '"').slice(0, 160), url: m[2], at: m[3] }))
    .filter((n) => /injur|out for|ruled out|questionable|doubtful|sidelined|suspend|miss(es|ing)? /i.test(n.title) && !/women|football/i.test(n.title) && norm(n.title).includes(w)).slice(0, 2);
}
async function flags(G) { const [mh, ma, nh, na] = await Promise.all([missing(G.hid), missing(G.aid), news(G.hshort), news(G.ashort)]); return { home: { miss: mh, news: nh }, away: { miss: ma, news: na } }; }
// ---------- today's board ----------
const { day, min } = et(NOW), start = (g) => new Date(g.start || g.commence_time).getTime();
async function load(d) {
  const [an, pg, ka, es] = await Promise.all([anGames(SPORT, d), pinGames(SPORT), kalEvents(SPORT), J(`${ESPN}/scoreboard?dates=${d}&groups=50&limit=500`)]);
  const G = [...an.values()].filter((g) => et(g.start).day === d);
  const E = (es?.events || []).map((e) => { const c = e.competitions[0], s = Object.fromEntries(c.competitors.map((x) => [x.homeAway, x.team])); return { id: e.id, t: Date.parse(e.date), h: s.home, a: s.away, nu: !!c.neutralSite }; });
  for (const g of G) {
    g.pin = matchPin(g, pg); g.kal = kalFor(ka, { mk: 'm', side: 'home', matchup: `${g.away} @ ${g.home}`, commence_time: g.start });
    const e = E.find((x) => x.h && x.a && Math.abs(x.t - start(g)) < 12 * 3600e3 && nameHit(x.h.displayName, g.hn) && nameHit(x.a.displayName, g.an));
    g.neutral = !!e?.nu; g.eid = e?.id; g.hid = e?.h?.id; g.aid = e?.a?.id; g.hshort = e?.h?.location || g.home; g.ashort = e?.a?.location || g.away;
    const h = rating(g.home), a = rating(g.away); g.proj = h && a && h.key !== a.key ? project(h.v, a.v, g.neutral) : null; if (!g.proj) g.norate = true;
  }
  const off = G.filter((g) => g.proj && (g.pin?.t || g.books.draftkings?.t)).map((g) => (g.pin?.t || g.books.draftkings.t)[0] - g.proj.total); const o = off.length >= 5 ? median(off) : 0; for (const g of G) g.off = o;
  return { G, off: o };
}
const DKURL = 'https://sportsbook.draftkings.com/leagues/basketball/ncaab';
async function send(body, hash) {
  if (NOTIFY.alerts === 'paused' || NOTIFY.argon_alerts === 'paused') return 'alerts paused'; if (min < 418 || min >= 1425) return 'outside alert hours';
  if (process.env.DRY) return 'dry: ' + body;
  return pushSend({ title: NOTIFY.title || 'Message', body, url: (NOTIFY.app_url || 'https://random228967.github.io/Cbb-/') + '#argon' + (hash || '') });
}
async function main() {
  const rt = await refreshRatings(); setRatings(rt);
  const D = led.days[day] = led.days[day] || { used: 0 }, D2 = D.v2 = D.v2 || { used: 0 }, B = await load(day), byId = new Map(B.G.map((g) => [g.gid, g]));
  const feedOk = B.G.length > 0 && !feedFail.size;
  const wave = min >= 900 && min < 1410 ? 2 : min >= 570 && min < 900 ? 1 : 0, key = 'w' + wave, due = !!wave && !D2[key] && feedOk;
  let C = read(CFILE, { day, g: {} }); if (C.day !== day) C = { day, g: {} };
  const next = B.G.filter((g) => start(g) > NOW + 10 * 60e3 && g.books.draftkings && !chalk(g)), pre = led.picks.filter((p) => p.status === 'OPEN' && !p.pretip && (start(p) - NOW) / 60e3 <= 62 && (start(p) - NOW) / 60e3 >= 5).map((p) => byId.get(p.gid)).filter(Boolean);
  const want_ = due || process.env.RUN_NOW === '1' ? next : [...new Set(pre)]; if (want_.length) { await projections(want_, C); fs.writeFileSync(CFILE, JSON.stringify(C)); }
  for (const g of B.G) { g.dim = C.g[g.gid]?.dim || null; g.bpi = C.g[g.gid]?.bpi || null; }
  const runNow = process.env.RUN_NOW === '1', capped = runNow || (due && D2.used < (wave === 1 ? W1_CAP : DAY_CAP));
  if (capped || pre.length) { const lv = await liveBooks(D); if (lv) { addLive(B.G, lv); D.live_at = new Date(NOW).toISOString(); } else console.log('no live 3-book check; DraftKings from the free feed'); }
  // 1) follow open picks: newest DraftKings price and sharp fair chance before tip (the last one is the close), then grade
  const old = {}; for (const p of led.picks) if (p.status === 'OPEN') {
    let g = byId.get(p.gid); if (!g && p.day !== day) { old[p.day] = old[p.day] || await anGames(SPORT, p.day); g = old[p.day].get(p.gid); }
    if (!g) { if (NOW - start(p) > 4 * 86400e3) { p.status = 'VOID'; p.note = 'game not found'; } continue; }
    if (start(g) > NOW && !g.final) {
      p.commence_time = g.start; const s = sharp(g, p.mk, p.mk === 'm' ? null : p.mk === 't' ? p.line : p.side === 'home' ? p.line : -p.line), A = p.side === 'home' || p.side === 'over';
      if (s) { p.close_sharp = r4(A ? s.p : 1 - s.p); p.close_src = s.src; p.clv = r4(p.close_sharp * dec(p.price) - 1); }
      const v2 = p.v === 'v2', q = price1(g, p.mk, p.side, p.book); if (q && q.edge != null) p.now = { line: q.line, price: q.price, edge: v2 ? q.edge : q.pts, limit: q.limit ?? null, at: new Date(NOW).toISOString() };
      if (g.live || v2) { p.books3 = byBook(quotes(g, p.mk, p.side).map((o) => (v2 ? o : { ...o, edge: o.pts }))); p.books3_at = new Date(NOW).toISOString(); }
    } else if (g.final && Number.isFinite(g.hs) && Number.isFinite(g.as)) {
      const m = g.hs - g.as, r = p.mk === 't' ? (p.side === 'over' ? 1 : -1) * (g.hs + g.as - p.line) : (p.side === 'home' ? m : -m) + (p.mk === 's' ? p.line : 0);
      p.status = r > 0 ? 'WIN' : r < 0 ? 'LOSS' : 'PUSH'; p.pnl = Number((r > 0 ? p.stake * (dec(p.price) - 1) : r < 0 ? -p.stake : 0).toFixed(2)); p.score = `${g.away} ${g.as} @ ${g.home} ${g.hs}`; p.graded_at = new Date(NOW).toISOString(); delete p.now;
    }
  }
  // 2) pre-tip check, 60 minutes out: price against the limit, missing regulars, news
  for (const p of led.picks) if (p.status === 'OPEN' && !p.pretip && byId.has(p.gid)) {
    const left = (start(p) - NOW) / 60e3; if (left > 62 || left < 5) continue; const g = byId.get(p.gid), f = await flags(g), n = p.now;
    const had = new Set([...(p.flags?.home.miss || []), ...(p.flags?.away.miss || [])].map((x) => x[0]).concat([...(p.flags?.home.news || []), ...(p.flags?.away.news || [])].map((x) => x.title)));
    const newF = [...f.home.miss, ...f.away.miss].some((x) => !had.has(x[0])) || [...f.home.news, ...f.away.news].some((x) => !had.has(x.title)), gone = !!n && !(n.edge > (p.v === 'v2' ? EV_FLOOR : V1_FLOOR));
    p.flags = f; p.pretip = { at: new Date(NOW).toISOString(), gone, news: newF };
    if (gone || newF) p.pretip.alert = await send(gone ? 'One from earlier is off now. Tap to see it.' : 'Update on one from earlier. Tap to see it.');
  }
  // 3) price every game still to come
  const soon = B.G.filter((g) => start(g) > NOW + 10 * 60e3 && (g.books.draftkings || g.live)), all = [], boost = []; let blocked = 0, norate = 0;
  for (const g of soon) {
    if (chalk(g)) { blocked++; continue; } if (!g.dim || !(g.bpi || g.proj)) norate++;
    const c = []; for (const mk of ['s', 'm', 't']) for (const side of mk === 't' ? ['over', 'under'] : ['home', 'away']) { const q = quotes(g, mk, side), o = best(q); if (o) c.push({ g, ...o, books3: byBook(q) }); }
    all.push(...c.filter((x) => x.edge != null && !(x.mk === 't' && spreadSize(g) >= TOTAL_CHALK)));
    const b = c.filter((x) => x.price <= 300 && !(x.mk === 'm' && x.price > 0 && x.price < 140) && x.raw_ev > -0.08).sort((x, y) => y.p_sharp * (dec(y.price) - 1) * 0.3 + y.raw_ev - x.p_sharp * (dec(x.price) - 1) * 0.3 - x.raw_ev)[0];
    if (b) boost.push(b);
  }
  all.sort((a, b) => b.edge - a.edge);
  if (process.env.DUMP) fs.writeFileSync('argon_dump.json', JSON.stringify(all.map(({ g, ...o }) => ({ ...o, matchup: `${g.away} @ ${g.home}`, dim: g.dim, bpi: g.bpi, mac: g.proj, off: g.off, pin: g.pin && { s: g.pin.s, t: g.pin.t, m: g.pin.m }, kal: g.kal, dk: g.books.draftkings, neutral: g.neutral }))));   // tests only
  // 4) the two waves
  // Dimers not posted yet (or down): try again every 15 minutes until 11 AM (wave 1) / 5 PM (wave 2) instead of using the wave up.
  let made = []; const ready = next.filter((g) => g.dim).length >= 0.4 * next.length || min >= (wave === 1 ? 660 : 1020);
  if (due && !ready && !runNow) console.log('wave', wave, 'waiting for Dimers');
  if (runNow || (due && ready)) {
    const cap = runNow || wave !== 1 ? DAY_CAP : W1_CAP, room = Math.max(0, cap - D2.used), taken = new Set(led.picks.map((p) => p.gid)), pickd = [];
    for (const x of all) { if (!(x.edge > EV_FLOOR)) break; if (taken.has(x.g.gid)) continue; taken.add(x.g.gid); pickd.push({ x, want: BANK * half(x.p_blend, x.price) }); }   // one play per game, highest EV first
    const sum = pickd.reduce((t, y) => t + y.want, 0), k = sum > room ? room / sum : 1;
    for (const { x, want } of pickd) {
      const stake = (k < 1 ? Math.floor(want * k * 10 + 1e-6) : Math.min(Math.round(want * 10), Math.floor((cap - D2.used) * 10 + 1e-6))) / 10; if (stake <= 0) { x.nobudget = true; continue; }
      const { g, ...o } = x, p = { id: `${g.gid}_v2`, v: 'v2', paper: true, gid: g.gid, day, wave: runNow ? 'manual' : wave, commence_time: g.start, matchup: `${g.away} @ ${g.home}`, home: g.home, away: g.away, neutral: g.neutral, ...o, kelly: Number(want.toFixed(2)), stake, link: o.link || DKURL, books3_at: o.books3 ? new Date(NOW).toISOString() : undefined, logged_at: new Date(NOW).toISOString(), status: 'OPEN', pnl: 0 };
      p.flags = await flags(g).catch(() => ({ home: { miss: [], news: [] }, away: { miss: [], news: [] } }));
      D2.used = Number((D2.used + stake).toFixed(2)); led.picks.push(p); made.push(p);
    }
    D2[runNow ? 'now' : key] = { at: new Date(NOW).toISOString(), games: soon.length, picks: made.length };
    if (made.length) { const r = await send(`Got ${made.length === 1 ? 'one' : made.length} for today. Tap to see ${made.length === 1 ? 'it' : 'them'}.`), ok = /sent [1-9]/.test(r) || /^dry/.test(r); for (const p of made) if (ok) p.alerted_at = new Date().toISOString(); else if (r !== 'alerts paused') p.alert_failed = r; console.log('alert:', r); if (!ok && r !== 'alerts paused') console.log('::error::ARGON ALERT NOT DELIVERED:', r); }
  } else if (wave && !D2[key]) console.log('wave', wave, 'waiting: feed not ready');
  const slim = ({ g, ...o }) => ({ ...o, gid: g.gid, matchup: `${g.away} @ ${g.home}`, t: g.start });
  const have = new Set(led.picks.map((p) => p.gid)), seen = new Set();
  led.board = { at: new Date(NOW).toISOString(), day, games: soon.length, blocked, norate, src: { dimers: soon.filter((g) => g.dim).length, bpi: soon.filter((g) => g.bpi).length, macfax: soon.filter((g) => g.proj).length }, off: Number(B.off.toFixed(1)), ratings: rt.date, ratings_err: rt.err || null, used: D2.used, cap: DAY_CAP, paper: true,
    watch: all.filter((x) => { const k = `${x.g.gid}_${x.mk === 't' ? 't' : 'g'}`; if (have.has(x.g.gid) || seen.has(k)) return false; seen.add(k); return true; }).slice(0, 8).map((x) => ({ ...slim(x), why: x.edge > EV_FLOOR ? (x.nobudget ? 'Daily budget used' : wave && D2[key] && D2[key].picks != null ? 'Cleared the floor after the wave' : 'Waiting for the next wave') : 'Below the 4.0% EV floor' })),
    boost: boost.sort((x, y) => y.p_sharp * dec(y.price) * 1 + y.p_sharp * (dec(y.price) - 1) * 0.3 - x.p_sharp * dec(x.price) - x.p_sharp * (dec(x.price) - 1) * 0.3).slice(0, 6).map(slim) };
  for (const k of Object.keys(led.days)) if (k < et(NOW - 30 * 86400e3).day) delete led.days[k];
  led.updated_at = new Date(NOW).toISOString(); fs.writeFileSync(FILE, JSON.stringify(led));
  console.log(`argon ${day} ${Math.floor(min / 60)}:${String(min % 60).padStart(2, '0')} | games ${B.G.length}, to come ${soon.length}, 20+ skipped ${blocked}, no Dimers or only one projection ${norate}, Dimers ${soon.filter((g) => g.dim).length}, BPI ${soon.filter((g) => g.bpi).length}, MacFax ${soon.filter((g) => g.proj).length}, Pinnacle on ${soon.filter((g) => g.pin).length} | total offset ${B.off.toFixed(1)} | new picks ${made.length}, used $${D2.used} | ratings ${rt.date}`);
  for (const p of made) console.log('PICK', p.matchup, p.selection, amS(p.price), 'sharp', p.p_sharp, 'model', p.p_model, JSON.stringify(p.src), 'blend', p.p_blend, 'edge', p.edge, '$' + p.stake, 'limit', p.limit);
  if (soon.some((g) => g.norate)) console.log('no rating for:', soon.filter((g) => g.norate).map((g) => [g.home, g.away].filter((n) => !rating(n)).join(' / ')).join(', '));
}
if (process.env.ARGON_LIB !== '1') await main();
export { setRatings, models, matchPin, project, power, half, limitOf, price1 };
