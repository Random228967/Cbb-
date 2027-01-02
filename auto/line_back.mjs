// LINE BACK (user request, Dec 30 2026): when he ticks "Line wasn't there", keep looking for that line until the game. If it comes back AND is still a bet, the bet returns to Picks and one alert goes out. NEVER places a bet.
// Runs at the end of every scanner pass (auto/ev_scan.mjs, about every 1.5 minutes, 6:58 AM - 11:45 PM ET). With nothing ticked it does nothing and costs nothing.
// RULES
//  1. The price feed can keep showing a line the book has already pulled (that is often why it "wasn't there"). So a line counts as back only after we saw it gone, or 30 minutes after the tick. If he ticks the same bet again, only after we saw it gone.
//  2. Still a bet: scanner picks need the scanner's own edge at the new price; totals need the same worst line and price, and the same cutoff times as the app; props need the same edge, minutes, book count, 3% price limit and injury rules.
//  3. Never a second bet on a game or player he already has, and never the other side.
// COST: game lines are watched on the free feed; a live Odds API check (1 credit) is made only when the free feed shows the line. Props have no free feed: 1 credit a look, every 30-60 minutes. Daily caps below, and the usual credit floors.
// On a return, bet_checks.json gets missing_at: null, missed_at: <the tick>, back: {price, book, link...}; the app and the other jobs then treat it as a live bet again. line_back.json holds what was seen (no picks are made here).
import fs from 'node:fs';
import { find, toks, okPrice } from './morning.mjs';
import { balance, BET_FLOOR, PROP_FLOOR, lean } from './credits.mjs';
import { needEdge, propsFull, fpPaper } from './bet_rules.mjs';
import { pushSend } from './push_lib.mjs';
import { isLocked, open, seal, loadKey } from './lock.mjs';
const MIN = 60e3, env = process.env, MINE = ['draftkings', 'fanduel', 'fanatics'], NAME = { draftkings: 'DraftKings', fanduel: 'FanDuel', fanatics: 'Fanatics' };
const iso = (t) => new Date(t).toISOString(), dec = (o) => (o > 0 ? 1 + o / 100 : 1 + 100 / -o), imp = (o) => 1 / dec(o), read = (f, d) => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch (e) { return d; } };
const median = (a) => { const s = [...a].sort((x, y) => x - y), n = s.length; return n % 2 ? s[(n - 1) / 2] : (s[n / 2 - 1] + s[n / 2]) / 2; };
const etp = (t) => Object.fromEntries(new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(new Date(t)).map((x) => [x.type, x.value])), ymd = (t) => { const e = etp(t); return e.year + e.month + e.day; };
const clock = (t) => new Date(t).toLocaleTimeString('en-US', { timeZone: 'America/New_York', hour: 'numeric', minute: '2-digit' });
export const caps = (now) => (lean(now) ? { game: 10, prop: 10 } : { game: 30, prop: 30 });   // credits a day
export const WAIT = 30 * MIN, STOP = 10 * MIN;
const AN = { NCAAB: 'ncaab', NBA: 'nba', WNBA: 'wnba', NHL: 'nhl', NFL: 'nfl', NCAAF: 'ncaaf', MLB: 'mlb' }, OA = { NCAAB: 'basketball_ncaab', NBA: 'basketball_nba', WNBA: 'basketball_wnba', NHL: 'icehockey_nhl', NFL: 'americanfootball_nfl', NCAAF: 'americanfootball_ncaaf', MLB: 'baseball_mlb' }, OAM = { s: 'spreads', t: 'totals', m: 'h2h' };
const AN_BOOK = { 68: 'draftkings', 1997: 'draftkings', 1968: 'fanduel', 69: 'fanduel', 1368: 'betmgm', 75: 'betmgm', 1969: 'caesars', 123: 'caesars', 1964: 'bet_rivers_co', 71: 'bet_rivers_co', 79: 'bet365' }, AN_PREF = [68, 1968, 69, 1368, 75, 1969, 123, 1964, 71, 79];   // same list as auto/ev_scan.mjs
const la = (x) => String(x || '').replace(/^los angeles\b/i, 'LA'), sim = (a, b) => { const A = toks(la(a)), B = toks(la(b)); return [...A].filter((x) => B.has(x)).length / Math.max(1, new Set([...A, ...B]).size); };
export const match = (it, L) => find({ t: it.t, home: la(it.home), away: la(it.away) }, L, (x) => la(x.home), (x) => la(x.away), (x) => x.t);
const http = (u, ms = 20000) => fetch(u, { headers: { 'user-agent': 'Mozilla/5.0', accept: 'application/json' }, signal: AbortSignal.timeout(ms) });

// ---- what he is waiting for ----
export function watched(checks, D, now) {
  const out = [], ev = {}; for (const p of [...(D.pin || []), ...(D.ev || [])]) if (p.bet) (ev[String(p.pick_id).replace(/^evp?_/, '')] ||= []).push(p);
  for (const [key, c] of Object.entries(checks)) {
    if (!c || !c.missing_at || c.placed_at) continue; const i = key.indexOf('|'), src = key.slice(0, i), id = key.slice(i + 1); let it = null;
    if (src === 'ev') {
      const P = ev[id], p = P && (P.find((x) => x.pin_close_fair != null) || P[0]), lp = !p && (D.live || []).find((x) => x.pick_id === id && x.bet);
      if (p && p.status === 'OPEN' && OAM[p.mk]) { const [a, h] = p.home && p.away ? [p.away, p.home] : String(p.matchup || '').split(' @ '); it = { kind: 'ev', lg: p.league, mk: p.mk, side: p.side, line: p.mk === 'm' ? null : Number(p.line), home: h, away: a, t: p.commence_time, book: p.book, fair: p.pin_close_fair ?? null, bad: P.some((x) => x.skip_alerted_at && x.edge_now === -0.1), gid: String(p.gid) }; }
      else if (lp && lp.status === 'OPEN') { const [a, h] = String(lp.game || '').split(' @ '), t = lp.line != null, team = String(lp.selection).replace(/ ML$/, ''); it = { kind: 'rule', lg: lp.sport, mk: t ? 't' : 'm', side: t ? lp.side : sim(team, h) >= sim(team, a) ? 'home' : 'away', line: t ? Number(lp.line) : null, home: h, away: a, t: lp.commence_time, book: 'draftkings', was: Number(lp.price) }; }
    } else if (src === 'morning' || src === 'night' || src === 'early') {
      const p = (D[src] || []).find((x) => x.id === id && x.bet && x.status === 'OPEN');
      if (p) { const e = etp(now), day = e.year + e.month + e.day, late = src === 'morning' ? now - new Date(p.logged_at) > 150 * MIN : day > p.day || (day === p.day && +e.hour * 60 + +e.minute > 690); if (!late) it = { kind: 'total', lg: 'NCAAB', mk: 't', side: p.side, line: Number(p.line), worst: Number(p.worst_line), home: p.home, away: p.away, t: p.commence_time, book: p.book }; }   // late = the app's own cutoffs (nuTotLate)
    } else if (src === 'fp') { const q = id.split('|'); if (q.length === 5 && /^player_/.test(q[4]) && c.row && c.row.sport !== 'NFL') it = { kind: 'prop', ev: q[0], player: q[1], side: q[2], line: Number(q[3]), mk: q[4], t: c.row.commence_time, row: c.row }; }
    if (it && new Date(it.t) - now > STOP) out.push({ key, tick: c.missing_at, ...it });
  }
  return out;
}
// ---- game lines ----
// Q = {book: [line, price, other side's price, link]} seen from our side of the bet
const sideOf = (it, x) => (it.mk === 't' ? it.side : (sim(it.side === 'home' ? it.home : it.away, x.home) >= sim(it.side === 'home' ? it.home : it.away, x.away) ? 'home' : 'away'));
export function quotes(it, x) { const s = sideOf(it, x), Q = {}; for (const [b, B] of Object.entries(x.B)) { const o = B[it.mk]?.[s], u = B[it.mk]?.[{ over: 'under', under: 'over', home: 'away', away: 'home' }[s]]; if (o) Q[b] = [o[0], o[1], u ? u[1] : null, o[2] || null]; } return Q; }
const good = (p) => Number.isFinite(p) && Math.abs(p) >= 100;
export function fits(it, Q, all) {   // -> offers at his books that are still this bet, best first. all = every book's quotes, for bets Pinnacle has not priced
  const o = []; for (const b of MINE) { const q = Q[b]; if (!q || !good(q[1])) continue; const [line, price, , link] = q; let ev = null;
    if (it.kind === 'total') { if (!okPrice(price) || !Number.isFinite(line) || !(it.side === 'over' ? line <= it.worst : line >= it.worst)) continue; ev = (it.side === 'over' ? -1 : 1) * line / 100 + dec(price) / 1000; }   // best line first, then price
    else {
      if (it.line != null && Number(line) !== it.line) continue;
      if (it.kind === 'rule') { if (imp(price) > imp(it.was) + 0.01) continue; ev = null; }
      else if (it.bad) continue;
      else if (it.fair != null) { ev = it.fair * dec(price) - 1; if (ev < needEdge({ league: it.lg, mk: it.mk }, b, it.lg === 'NCAAB' ? 0.025 : 0.03)) continue; }
      else {   // the scanner's half-bet rule: Pinnacle has no price, so compare with at least 4 other books now
        const X = Object.entries(all || {}).filter(([k, y]) => k !== b && good(y[1]) && good(y[2])); if (X.length < 4) continue;
        if (it.mk === 'm') { ev = median(X.map(([, y]) => imp(y[1]) / (imp(y[1]) + imp(y[2])))) * dec(price) - 1; if (ev < 0.05) continue; }
        else { const gap = (it.side === 'over' ? -1 : 1) * (line - median(X.map(([, y]) => y[0]))); if (gap < 1 - 1e-9 || gap > 2 + 1e-9) continue; }
      }
    }
    o.push({ book: b, line: line ?? null, price, link, ev });
  }
  return o.sort((a, b) => (b.ev ?? dec(b.price)) - (a.ev ?? dec(a.price)));
}
export async function board(lg, day) {   // free feed, every book's main line
  if (!AN[lg]) return null; let j = null; try { const r = await http(`https://api.actionnetwork.com/web/v2/scoreboard/${AN[lg]}?period=game${lg === 'NCAAB' ? '&division=D1' : ''}&bookIds=${AN_PREF.join(',')}&date=${day}`); if (r.ok) j = await r.json(); } catch (e) { /* next pass */ } if (!j) return null;
  return (j.games || []).filter((g) => g.status == null || g.status === 'scheduled').map((g) => { const T = Object.fromEntries((g.teams || []).map((t) => [t.id, t.full_name])), B = {};
    for (const id of [...AN_PREF].reverse()) { const e = g.markets?.[id]?.event; if (!e) continue; const M = B[AN_BOOK[id]] ||= {}; for (const [mk, f] of [['s', 'spread'], ['m', 'moneyline'], ['t', 'total']]) { const S = {}; for (const x of e[f] || []) if (!x.is_live && !x.is_alt_market && x.line_status !== 'suspended' && good(x.odds)) S[x.side] = [mk === 'm' ? null : Number(x.value), x.odds]; if (Object.keys(S).length >= 2) M[mk] = S; } }
    return { home: T[g.home_team_id], away: T[g.away_team_id], t: g.start_time, B }; });
}
export const shape = (J, mk) => (J || []).map((g) => ({ home: g.home_team, away: g.away_team, t: g.commence_time, B: Object.fromEntries((g.bookmakers || []).map((b) => { const m = (b.markets || []).find((x) => x.key === OAM[mk]), S = {}; for (const o of m?.outcomes || []) S[mk === 't' ? String(o.name).toLowerCase() : o.name === g.home_team ? 'home' : 'away'] = [o.point ?? null, o.price, o.link || m.link || b.link || null]; return [b.key, { [mk]: S }]; })) }));
// ---- props ----
const FIELD = { player_points: ['points', 2.2], player_rebounds: ['rebounds', 1.3], player_assists: ['assists', 1.4], player_threes: ['three_points_made', 1.3] };   // MK in auto/fp_tab.mjs
const Phi = (z) => { const t = 1 / (1 + 0.2316419 * Math.abs(z)), d = 0.3989423 * Math.exp(-z * z / 2), p = d * t * (0.3193815 + t * (-0.3565638 + t * (1.781478 + t * (-1.821256 + t * 1.330274)))); return z > 0 ? 1 - p : p; };
export const chance = (mu, line, k, side) => { const sd = Math.sqrt(k * Math.max(mu, 0.3) + (0.15 * mu) ** 2), w = Number.isInteger(line) ? 0.5 : 0; return side === 'Over' ? 1 - Phi((line + w - mu) / sd) : Phi((line - w - mu) / sd); };   // probOver in auto/fp_tab.mjs
const flat = (x) => String(x || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z ]/g, '').replace(/\b(jr|sr|ii|iii|iv)\b/g, '').replace(/\s+/g, ' ').trim();
export function propOffer(it, J, rows, now) {   // J = the event's live odds. -> {gone} | {why} | {row}
  const B = {}; for (const b of J.bookmakers || []) { const m = (b.markets || []).find((x) => x.key === it.mk); for (const o of m?.outcomes || []) if (o.description === it.player && Number(o.point) === it.line) (B[b.key] ||= {})[o.name] = [o.price, o.link || m.link || b.link || null]; }
  const mine = MINE.filter((b) => B[b]?.[it.side] && good(B[b][it.side][0]) && Math.abs(B[b][it.side][0]) <= 250).sort((a, b) => B[b][it.side][0] - B[a][it.side][0]); if (!mine.length) return { gone: true };
  const same = rows.filter((r) => r.event_id === it.ev && r.player === it.player && r.mk === it.mk), r0 = same.find((r) => r.side === it.side && Number(r.line) === it.line) || {}, P = same.sort((a, b) => String(b.proj_at || b.priced_at).localeCompare(String(a.proj_at || a.priced_at)))[0] || it.row, mu = Number(P.proj), mins = Number(P.minutes ?? it.row.minutes);
  const [field, k] = FIELD[it.mk] || []; if (!field || !Number.isFinite(mu)) return { why: 'no projection' };
  const full = Object.values(B).filter((x) => x.Over && x.Under), over = full.length ? median(full.map((x) => imp(x.Over[0]) / (imp(x.Over[0]) + imp(x.Under[0])))) : null, pm = over == null ? null : it.side === 'Over' ? over : 1 - over, n = Object.values(B).length;
  const bk = mine[0], price = B[bk][it.side][0], p = chance(mu, it.line, k, it.side), edge = p * dec(price) - 1, gap = (mu - it.line) / Math.max(it.line, 0.5) * (it.side === 'Over' ? 1 : -1);
  if (!(it.line > 3.5) || edge < 0.35 || gap < 0.2 || !(mins >= 20) || n < 4) return { why: 'no longer passes the bet rules' };
  if (pm == null || pm * dec(price) - 1 < -0.03 - 1e-9) return { why: 'price too far under fair' };
  const off = Object.entries(B).filter(([, x]) => x[it.side]).sort((a, b) => b[1][it.side][0] - a[1][it.side][0])[0], r2 = (x) => Number(x.toFixed(3)), nm = (b) => NAME[b] || { betmgm: 'BetMGM', williamhill_us: 'Caesars', betrivers: 'BetRivers', espnbet: 'ESPN Bet' }[b] || b;
  const row = { ...it.row, ...r0, event_id: it.ev, player: it.player, mk: it.mk, stat: field, side: it.side, line: it.line, proj: mu, minutes: mins, gap: r2(gap), p_model: r2(p), p_market: r2(pm), n_books: n, edge: r2(p * dec(off[1][it.side][0]) - 1), best: { book: off[0], name: nm(off[0]), price: off[1][it.side][0], link: off[1][it.side][1] }, mine: { book: bk, name: NAME[bk], price, edge: r2(edge), link: B[bk][it.side][1] },
    books3: Object.fromEntries(MINE.filter((b) => B[b]?.[it.side]).map((b) => [b, { price: B[b][it.side][0], link: B[b][it.side][1] }])), priced_at: iso(now), bet_state: 'now', play_now: true, bet_now_at: iso(now), checked_live: `${clock(now)} ET: ${NAME[bk]} ${price > 0 ? '+' : ''}${price}` };
  for (const f of ['early', 'wait_reason', 'bet_note', 'fyi', 'pin', 'old_rule_hold', 'manual_skip', 'one_off']) delete row[f]; return { row };
}
export function injuryHold(it, rows, espn) {   // -> reason or null. He must be clear himself; a hold the props job already has on him counts too
  if (rows.some((r) => r.event_id === it.ev && flat(r.player) === flat(it.player) && r.mk === it.mk && r.paper_only)) return 'paper pick (cleared late after an injury hold)';
  if (!Array.isArray(espn?.injuries)) return 'injury report unavailable';
  for (const t of espn.injuries) for (const e of t.injuries || []) if (flat(e.athlete?.displayName) === flat(it.player)) { const c = String(e.shortComment || e.longComment || ''); if (/^out$/i.test(e.status || '') || !/(?<!not )\bavailable\b|\bprobable\b|will play|cleared to play|will return/i.test(c)) return 'injury report'; }
  return rows.some((r) => r.event_id === it.ev && r.player === it.player && (r.bet_state === 'out' || (r.bet_state === 'wait' && /uestionable|new absence|injury news/.test(r.wait_reason || '')))) ? 'injury hold' : null;
}
// ---- never a second bet, never the other side ----
export function taken(it, checks, D) {
  if (it.kind === 'prop') return Object.entries(checks).some(([k, c]) => { if (!k.startsWith('fp|') || !c?.placed_at) return false; const q = k.slice(3).split('|'); return q[0] === it.ev && q[1] === it.player && q[4] === it.mk; });
  const live = (k, bet) => k !== it.key && (checks[k]?.placed_at || (bet && !checks[k]?.missing_at)), hit = (p, a, h) => !!match(it, [{ home: h, away: a, t: p.commence_time }]);
  for (const p of [...(D.ev || []), ...(D.pin || [])]) if (p.status === 'OPEN' && p.league === it.lg && (p.mk === 't') === (it.mk === 't')) { const [a, h] = p.home && p.away ? [p.away, p.home] : String(p.matchup || '').split(' @ '); if (live('ev|' + String(p.pick_id).replace(/^evp?_/, ''), p.bet) && hit(p, a, h)) return true; }
  if (it.lg === 'NCAAB' && it.mk === 't') for (const s of ['morning', 'night', 'early']) for (const p of D[s] || []) if (p.status === 'OPEN' && live(`${s}|${p.id}`, p.bet) && hit(p, p.away, p.home)) return true;
  return false;
}
// ---- one look ----  io: {odds(url) -> {ok, j, last}, left() -> credits left or null, cache}
export async function look({ checks, D, st, now, notify = {}, io }) {
  const day = ymd(now), items = watched(checks, D, now).filter((x) => x.kind !== 'prop' || !fpPaper(notify)), back = []; let changed = false; st.w ||= {}; st.credits ||= {};
  for (const k of Object.keys(st.credits)) if (k < day) { delete st.credits[k]; changed = true; }
  for (const k of Object.keys(st.w)) if (new Date(st.w[k].t || 0) < now) { delete st.w[k]; changed = true; }
  if (!items.length) return { back, changed, items }; const used = (st.credits[day] ||= { game: 0, prop: 0 }), cap = caps(now), CK = { ...checks };
  let left; const may = async (kind) => { if (!io.odds || notify.odds_api === 'off' || used[kind] >= cap[kind]) return false; if (left === undefined) left = await io.left(); return left != null && left > (kind === 'prop' ? PROP_FLOOR : BET_FLOOR) + 10; };
  const pay = async (kind, u) => { const r = await io.odds(u); used[kind] += r.last ?? 1; if (left != null) left -= r.last ?? 1; changed = true; return r.ok ? r.j : null; };
  for (const it of items) { const w = (st.w[it.key] ||= { t: it.t, backs: 0 }); if (w.tick !== it.tick) { w.tick = it.tick; delete w.gone_at; delete w.at; delete w.why; changed = true; } it.w = w; it.ready = () => !!w.gone_at || (!w.backs && now - new Date(it.tick) >= WAIT); it.free = 0; }
  const gone = (it) => { if (!it.w.gone_at) { it.w.gone_at = iso(now); changed = true; } }, why = (it, y) => { if (it.w.why !== y) { it.w.why = y; changed = true; } }, since = (it) => (it.w.at ? now - new Date(it.w.at) : Infinity);
  const ret = (it, b) => { back.push({ key: it.key, tick: it.tick, back: { at: iso(now), ...b } }); CK[it.key] = { ...CK[it.key], missing_at: null }; it.w.backs++; delete it.w.why; changed = true; };
  // game lines
  const F = {}, L = {};
  for (const it of items.filter((x) => x.kind !== 'prop')) {
    if (taken(it, CK, D)) { why(it, 'already have a bet on this game'); continue; }
    const fk = it.lg + ymd(it.t); if (!(fk in F)) F[fk] = await board(it.lg, ymd(it.t)); const x = F[fk] && match(it, F[fk]), Q = x ? quotes(it, x) : {}, shown = fits(it, Q, Q), fan = it.book === 'fanatics';   // Fanatics is not on the free feed
    if (x && !fan && (Q.draftkings || Q.fanduel) && !shown.length) gone(it);
    if (!it.ready() || !(shown.length || (fan && since(it) >= 60 * MIN) || (!x && since(it) >= 60 * MIN)) || since(it) < (shown.length && it.w.gone_at > (it.w.at || '') ? 5 : 30) * MIN) continue;
    const lk = it.lg + it.mk; if (!(lk in L)) { const c = io.cache?.get(lk, now); L[lk] = c || (OA[it.lg] && await may('game') ? await pay('game', `https://api.the-odds-api.com/v4/sports/${OA[it.lg]}/odds/?apiKey=${encodeURIComponent(env.ODDS_API_KEY || '')}&markets=${OAM[it.mk]}&bookmakers=${MINE.join(',')}&oddsFormat=american&includeLinks=true&includeSids=true`) : null); if (L[lk] && !c) io.cache?.set(lk, L[lk], now); }
    if (!L[lk]) continue; it.w.at = iso(now); changed = true;
    const y = match(it, shape(L[lk], it.mk)), LQ = y ? quotes(it, y) : {}, ok = fits(it, LQ, { ...Q, ...LQ })[0]; if (!ok) { gone(it); continue; }
    ret(it, { book: ok.book, line: ok.line, price: ok.price, link: ok.link, ...(it.kind === 'ev' && ok.ev != null ? { ev: Number(ok.ev.toFixed(4)) } : {}), books3: Object.fromEntries(fits(it, LQ, { ...Q, ...LQ }).filter((o) => o.line === ok.line).map((o) => [o.book, { price: o.price, line: o.line, link: o.link }])) });
  }
  // props: one call per game covers every stat he is waiting for in it
  const G = {}; for (const it of items) if (it.kind === 'prop') { if (taken(it, CK, D)) { why(it, 'already have a bet on this player'); continue; } (G[it.ev] ||= []).push(it); } let espn;
  for (const [ev, I] of Object.entries(G).sort((a, b) => new Date(a[1][0].t) - new Date(b[1][0].t))) {
    const gap = new Date(I[0].t) - now > 180 * MIN ? 60 : 30, due = I.filter((it) => now - new Date(it.tick) >= WAIT && since(it) >= gap * MIN); if (!due.length) continue; const mks = [...new Set(due.map((it) => it.mk))];
    if (used.prop + mks.length > cap.prop || !await may('prop')) continue;
    const j = await pay('prop', `https://api.the-odds-api.com/v4/sports/basketball_nba/events/${encodeURIComponent(ev)}/odds?apiKey=${encodeURIComponent(env.ODDS_API_KEY || '')}&bookmakers=draftkings,fanduel,fanatics,betmgm,williamhill_us,betrivers,espnbet&markets=${mks.join(',')}&oddsFormat=american&includeLinks=true&includeSids=true`);
    for (const it of due) { it.w.at = iso(now); if (!j) continue; const o = propOffer(it, j, D.props || [], now); if (o.gone) { gone(it); continue; } if (o.why) { why(it, o.why); continue; } if (!it.ready()) continue;
      if (espn === undefined) espn = await io.injuries(); const h = injuryHold(it, D.props || [], espn); if (h) { why(it, h); continue; }
      const half = !propsFull(notify, now); o.row.stake = half ? '$15' : '$30'; o.row.stake_u = half ? 0.5 : 1; ret(it, { book: o.row.mine.book, line: it.line, price: o.row.mine.price, link: o.row.mine.link, row: o.row }); }
  }
  return { back, changed, items };
}
// Puts the returned bets into a fresh copy of the ticks. A tick he changed meanwhile wins. -> keys really returned
export function apply(data, back, now) { const did = []; for (const b of back) { const e = data.checks?.[b.key]; if (!e || e.placed_at || e.missing_at !== b.tick) continue; data.checks[b.key] = { ...e, missing_at: null, missed_at: b.tick, back: b.back, updated_at: iso(now) }; did.push(b.key); } return did; }

// reads the newest copy from GitHub, edits it and saves it. Shared with auto/remind.mjs
export const save = (() => {
  const U = `https://api.github.com/repos/${env.GITHUB_REPOSITORY}/contents/`, H = { Authorization: `Bearer ${env.GITHUB_TOKEN}`, Accept: 'application/vnd.github+json' }, wait = (ms) => new Promise((z) => setTimeout(z, ms));
  return async (file, edit) => {   // edit(fresh copy or null) -> new content, or null for nothing to save
    for (let i = 0; i < 5; i++) { if (i) await wait(800 * i + Math.random() * 800);
      const r = await fetch(U + file + '?ref=main', { headers: H, signal: AbortSignal.timeout(20000) }).catch(() => null); if (!r || (!r.ok && r.status !== 404)) continue;
      let sha, data = null; if (r.ok) { const j = await r.json(); sha = j.sha; let t = Buffer.from(j.content || '', 'base64').toString('utf8'); if (!t.trim()) { const b = await fetch(`https://api.github.com/repos/${env.GITHUB_REPOSITORY}/git/blobs/${sha}`, { headers: H, signal: AbortSignal.timeout(20000) }).catch(() => null); if (b?.ok) t = Buffer.from((await b.json()).content || '', 'base64').toString('utf8'); } if (!t.trim()) continue; data = JSON.parse(isLocked(t) ? open(t, loadKey()) : t); }   // an unreadable copy is never written over
      const out = edit(data); if (!out) return true;
      const w = await fetch(U + file, { method: 'PUT', headers: H, body: JSON.stringify({ message: 'Line check', branch: 'main', content: Buffer.from(seal(JSON.stringify(out, null, 1), loadKey())).toString('base64'), ...(sha ? { sha } : {}) }), signal: AbortSignal.timeout(20000) }).catch(() => null); if (w?.ok) return true;
    } return false;
  };
})();
export async function main({ ev, pin } = {}) {
  const now = Date.now(), notify = read('auto/notify.json', {}), checks = read('bet_checks.json', {}).checks || {}, st = read('line_back.json', { schema: 'line_back_v1', note: "Lines ticked \"Line wasn't there\" and what the app has seen since (auto/line_back.mjs).", w: {}, credits: {} }), P = (f) => read(f, {}).picks || [];
  if (!st.alert_due && !Object.values(checks).some((c) => c && c.missing_at && !c.placed_at) && !Object.keys(st.w || {}).length) return;
  const D = { ev: ev || P('ev_ledger.json'), pin: pin || P('ev_pin_ledger.json'), live: P('live_tests_ledger.json'), morning: P('morning_ledger.json'), night: P('night_ledger.json'), early: P('early_ledger.json'), props: read('fp_today.json', {}).rows || [] };
  const cf = (k) => `/tmp/oa_cache_${k}.json`, io = {   // the same 3-minute price cache the scanner uses, so one paid check serves both
    cache: { get: (k, t) => { const c = read(cf(k), null); return c && c.data && t - c.at < 3 * MIN ? c.data : null; }, set: (k, data, t) => { try { fs.writeFileSync(cf(k), JSON.stringify({ at: t, data })); } catch (e) { /* only a cache */ } } },
    left: balance, injuries: async () => { try { const r = await http('https://site.api.espn.com/apis/site/v2/sports/basketball/nba/injuries'); return r.ok ? await r.json() : null; } catch (e) { return null; } },
    odds: env.ODDS_API_KEY ? async (u) => { try { const r = await http(u, 25000), n = r.headers.get('x-requests-last'); return { ok: r.ok, j: r.ok ? await r.json() : null, last: n == null || n === '' ? 1 : Number(n) }; } catch (e) { return { ok: false, last: 1 }; } } : null };
  const R = await look({ checks, D, st, now, notify, io }); if (R.items.length) console.log(`line back: watching ${R.items.length}, back ${R.back.length}, credits today ${JSON.stringify(st.credits[ymd(now)])}`);
  let did = []; if (R.back.length) { const ok = await save('bet_checks.json', (d) => { if (!d) return null; did = apply(d, R.back, Date.now()); if (!did.length) return null; d.updated_at = iso(Date.now()); return d; }); if (!ok) { did = []; console.log('::warning::a line came back but the tick could not be saved; trying again next pass'); }
    if (!ok) for (const b of R.back) st.w[b.key].backs--; }
  const due = st.alert_due && now - new Date(st.alert_due.at) < 60 * MIN ? st.alert_due.n : 0, n = did.length + due, had = !!st.alert_due, first = due ? st.alert_due.at : iso(now); delete st.alert_due;
  if (n && notify.alerts !== 'paused') { const app = notify.app_url || 'https://random228967.github.io/Cbb-/', s = await pushSend({ title: notify.title || 'Message', body: `${n === 1 ? 'One you missed is' : n + ' you missed are'} back (sent ${clock(Date.now())}). Tap to see ${n === 1 ? 'it' : 'them'}.`, url: app + (!due && R.back.length && R.back.every((b) => /^night\|/.test(b.key)) ? '#night' : '#morning') }); console.log('line back alert:', s); if (!/sent [1-9]/.test(s)) { st.alert_due = { at: did.length ? iso(now) : first, n }; console.log('::error::LINE BACK ALERT NOT DELIVERED'); } }
  if (R.changed || had || st.alert_due) if (!await save('line_back.json', () => st)) console.log('::warning::line_back.json not saved this time');
}
