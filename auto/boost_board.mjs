// BOOST BOARD (Dec 21 2026, user asked for a backtested system to use now). Finds the fairest-priced bet to put a sportsbook PROFIT BOOST on.
// Never bets, never alerts. 0 Odds API credits: Action Network (US books) + Pinnacle's public feed, plus NBA props already priced in fp_today.json.
// Backtest (research/strategy_tests/t_boost.py, t_boost_props.py): prices -200..-140, best one per book per day, 30% boost:
//   game moneylines 365 bets, won 60.5%, +8.0% ROI (expected +8.6%); NBA props 174 bets, won 61.5%, +13.2% (expected +9.6%). WITHOUT a boost: about -3% / +1% -> don't bet these unboosted.
// Fair chance = the LOWER of the proportional and power no-vig price at Pinnacle; the US books' median must also be within 4%.
import fs from 'node:fs';
import { pathToFileURL } from 'node:url';
export const LO = -200, HI = -140, MIN_EV = -0.04;
const UA = { 'user-agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36', accept: 'application/json' };
const PIN = 'https://guest.api.arcadia.pinnacle.com/0.1', PH = { ...UA, origin: 'https://www.pinnacle.com', referer: 'https://www.pinnacle.com/' };
const LG = { ncaab: ['NCAAB', 4, 'NCAA'], nba: ['NBA', 4, 'NBA'], nhl: ['NHL', 19, 'NHL'], nfl: ['NFL', 15, 'NFL'] };
const BOOK = { 68: 'draftkings', 1997: 'draftkings', 1968: 'fanduel', 69: 'fanduel', 1368: 'betmgm', 75: 'betmgm', 1969: 'caesars', 123: 'caesars', 1964: 'betrivers', 71: 'betrivers', 79: 'bet365' }, PREF = [68, 1968, 69, 1368, 75, 1969, 123, 1964, 71, 79];
export const imp = (o) => (o < 0 ? -o / (-o + 100) : 100 / (o + 100)), dec = (o) => (o > 0 ? 1 + o / 100 : 1 + 100 / -o);
export const amer = (d) => (d >= 2 ? Math.round((d - 1) * 100) : -Math.round(100 / (d - 1)));
export function power(a, b) { const p = imp(a), q = imp(b); let lo = 1, hi = 1.6; for (let i = 0; i < 40; i++) { const k = (lo + hi) / 2; if (p ** k + q ** k > 1) lo = k; else hi = k; } return p ** ((lo + hi) / 2); }
export const fairLow = (a, b) => Math.min(imp(a) / (imp(a) + imp(b)), power(a, b));
const med = (v) => { const s = [...v].sort((x, y) => x - y), n = s.length; return n % 2 ? s[(n - 1) / 2] : (s[n / 2 - 1] + s[n / 2]) / 2; };
const ALIAS = [[/^uc (riverside|irvine|davis|san diego|santa barbara)\b/, 'cal $1'], [/^(csu|cal st|cs) (fullerton|northridge|bakersfield|sacramento)\b/, 'cs $2'], [/^(wisc|wisconsin) (milwaukee|green bay)\b/, '$2'], [/^nc (wilmington|greensboro|asheville)\b/, 'unc $1'], [/^iu indianapolis\b/, 'iu indy'], [/^long island( university)?\b/, 'liu'], [/^illinois chicago\b/, 'uic'], [/^miami florida\b/, 'miami fl'], [/^miami ohio\b/, 'miami oh'], [/^nc st\b/, 'north carolina st'], [/^boston univ\b/, 'boston u'], [/^md eastern shore\b/, 'maryland eastern shore'], [/^central florida\b/, 'ucf'], [/^connecticut\b/, 'uconn']];
export function norm(x) { let n = String(x || '').toLowerCase().replace(/\(([a-z]{2})\)/g, ' $1 ').replace(/['’.]/g, '').replace(/&/g, ' and ').replace(/[^a-z0-9 ]/g, ' ').replace(/\b(saint|state|st)\b/g, 'st').replace(/^se /, 'southeast ').replace(/\s+/g, ' ').trim(); for (const [a, b] of ALIAS) n = n.replace(a, b); return n; }
export const hit = (a, b) => { const x = norm(a), y = norm(b); return x.length >= 3 && y.length >= 3 && (x === y || x.startsWith(y + ' ') || y.startsWith(x + ' ')); };
export function rank(games, now = Date.now()) {   // games: {lg,home,away,start,pin:[h,a],us:{book:[h,a]}}
  const out = { draftkings: [], fanduel: [], any: [] };
  for (const g of games) for (const i of [0, 1]) {
    const t = new Date(g.start).getTime(); if (t < now + 20 * 60e3 || t > now + 24 * 3600e3) continue;
    const p = i === 0 ? fairLow(g.pin[0], g.pin[1]) : fairLow(g.pin[1], g.pin[0]);
    const us = Object.entries(g.us).map(([b, v]) => [b, (i === 0 ? imp(v[0]) : imp(v[1])) / (imp(v[0]) + imp(v[1]))]);
    const okTo = amer((1 + MIN_EV) / p), base = { kind: 'game', lg: g.lg, pick: `${i === 0 ? g.home : g.away} to win`, game: `${g.away} @ ${g.home}`, start: g.start, p: +p.toFixed(4), ok_to: okTo };
    for (const b of ['draftkings', 'fanduel']) {
      const v = g.us[b]; if (!v) continue; const pr = v[i], oth = us.filter(([k]) => k !== b).map((x) => x[1]); if (oth.length < 3 || pr < LO || pr > HI) continue;
      const ev = p * dec(pr) - 1; if (ev < MIN_EV || ev > 0.1 || med(oth) * dec(pr) - 1 < MIN_EV) continue;
      out[b].push({ ...base, book: b, price: pr, ev: +ev.toFixed(4) });
    }
    const m = us.length >= 3 ? amer(1 / Math.min(p, med(us.map((x) => x[1])))) : null; if (m != null && okTo <= HI && okTo >= LO) out.any.push({ ...base, book: 'any', price: null, us_n: us.length });
  }
  return out;
}
export function props(rows, now = Date.now()) {
  const o = { draftkings: [], fanduel: [], fanatics: [] };
  for (const r of rows || []) {
    const t = new Date(r.commence_time).getTime();
    if (r.sport !== 'NBA' || !(r.line >= 3) || !(r.n_books >= 4) || r.p_market == null || r.bet_state === 'out' || t < now + 20 * 60e3 || t > now + 24 * 3600e3 || now - new Date(r.priced_at).getTime() > 4 * 3600e3) continue;
    let p = r.p_market; if (r.pin && r.pin.line === r.line && r.pin.over && r.pin.under) p = Math.min(p, r.side === 'Over' ? fairLow(r.pin.over, r.pin.under) : fairLow(r.pin.under, r.pin.over));
    for (const b of Object.keys(o)) { const x = (r.books3 || {})[b]; if (!x || x.price == null || x.price < LO || x.price > HI) continue; const ev = p * dec(x.price) - 1; if (ev < MIN_EV || ev > 0.1) continue;
      o[b].push({ kind: 'prop', lg: 'NBA', pick: `${r.player} ${r.side} ${r.line} ${r.stat}`, game: r.game, start: r.commence_time, p: +p.toFixed(4), ok_to: amer((1 + MIN_EV) / p), book: b, price: x.price, link: x.link || null, ev: +ev.toFixed(4), priced_at: r.priced_at, player: r.player }); }
  }
  return o;
}
// THREE-LEG BUILDER (Dec 31 2026, his request): legs from three different games at one book, each priced close to Pinnacle's no-vig price at the SAME line and to the US books' middle.
// Different games on purpose: a same-game parlay takes an extra cut (measured 2.8 to 3.6% on his saved slips) that these prices cannot show. Prices come from a free feed: check the slip before betting.
export function legs(all, book, now = Date.now()) {
  const o = [];
  for (const g of all) { const t = new Date(g.start).getTime(), B = g.alt?.[book]; if (!B || t < now + 20 * 60e3 || t > now + 24 * 3600e3) continue;
    const add = (mk, i, pick, pr, pin, us) => { if (!pin || us.length < 3 || pr < -400 || pr > 170) return; const fair = Math.min(i ? fairLow(pin[1], pin[0]) : fairLow(pin[0], pin[1]), med(us.map((v) => (imp(v[i])) / (imp(v[0]) + imp(v[1]))))), ev = fair * dec(pr) - 1; if (ev >= -0.035 && ev <= 0.05) o.push({ mk, pick, game: `${g.away} @ ${g.home}`, lg: g.lg, start: g.start, price: pr, p: +fair.toFixed(4), ev: +ev.toFixed(4) }); };
    const oth = (k, line) => Object.entries(g.alt).filter(([b, v]) => b !== book && v[k] && (line == null || v[k][0] === line)).map(([, v]) => (line == null ? v[k] : v[k].slice(1)));
    if (B.m) for (const i of [0, 1]) add('m', i, `${i ? g.away : g.home} to win`, B.m[i], g.ml, oth('m'));
    if (B.s) { const L = B.s[0], q = g.flip ? g.sp?.[-L] && [g.sp[-L][1], g.sp[-L][0]] : g.sp?.[L]; for (const i of [0, 1]) { const x = i ? -L : L; add('s', i, `${i ? g.away : g.home} ${x > 0 ? '+' : ''}${x || 'PK'}`, B.s[i + 1], q, oth('s', L)); } }
    if (B.t) for (const i of [0, 1]) add('t', i, `${i ? 'Under' : 'Over'} ${B.t[0]}`, B.t[i + 1], g.to?.[B.t[0]], oth('t', B.t[0])); }
  return o.sort((a, b) => b.ev - a.ev);
}
export function parlays(all, book, now) {   // the safer slip (+100 to +220) and the bigger one (+221 to +700), best value at a 50% boost
  const L = legs(all, book, now).slice(0, 45), C = { safer: null, bigger: null };
  for (let i = 0; i < L.length; i++) for (let j = i + 1; j < L.length; j++) for (let k = j + 1; k < L.length; k++) { const v = [L[i], L[j], L[k]]; if (new Set(v.map((x) => x.game)).size < 3) continue;
    const d = v.reduce((a, x) => a * dec(x.price), 1), p = v.reduce((a, x) => a * x.p, 1), am = amer(d), w = am < 100 || am > 700 ? null : am <= 220 ? 'safer' : 'bigger'; if (!w) continue; const at = (b) => p * (1 + (d - 1) * (1 + b)) - 1;
    if (!C[w] || at(.5) > C[w].ev50) C[w] = { legs: v, price: am, min_price: amer(1 + (d - 1) * 0.95), p: +p.toFixed(4), ev30: +at(.3).toFixed(4), ev50: +at(.5).toFixed(4) }; }
  return { ...C, n_legs: L.length };
}
const top = (v, n, key) => { const s = new Set(); return v.sort((a, b) => b.ev - a.ev).filter((x) => !s.has(x[key]) && s.add(x[key])).slice(0, n); };
const J = async (u, h) => { for (let a = 0; a < 3; a++) { try { const r = await fetch(u, { headers: h, signal: AbortSignal.timeout(20000) }); if (r.ok) return await r.json(); } catch (e) { /* retry */ } await new Promise((s) => setTimeout(s, 1500)); } return null; };
async function main() {
  const day = (d) => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York' }).format(new Date(Date.now() + d * 86400e3)).replace(/-/g, ''), games = [], all = [], stat = {}, okP = (o) => Number.isFinite(o) && Math.abs(o) >= 100 && Math.abs(o) <= 5000, lgs = {};
  for (const [k, [name, sid, pn]] of Object.entries(LG)) {
    const us = [];
    for (const d of [day(0), day(1)]) { const j = await J(`https://api.actionnetwork.com/web/v2/scoreboard/${k}?period=game&bookIds=${PREF.join(',')}&date=${d}${k === 'ncaab' ? '&division=D1' : ''}`, UA);
      for (const g of j?.games || []) {
        const h = (g.teams || []).find((t) => t.id === g.home_team_id), a = (g.teams || []).find((t) => t.id === g.away_team_id); if (!h || !a || !(new Date(g.start_time).getTime() > Date.now())) continue; const by = {}, alt = {};
        for (const [bid, m] of Object.entries(g.markets || {})) { const nm = BOOK[bid], ml = m.event?.moneyline || []; if (!nm) continue; const f = (s) => ml.find((o) => o.side === s && okP(o.odds) && o.line_status !== 'suspended'), x = f('home'), y = f('away'), rk = PREF.indexOf(Number(bid)); if (x && y && (!by[nm] || rk < by[nm][2])) by[nm] = [x.odds, y.odds, rk]; const X = (alt[nm] ||= { rk: 99 }); if (rk < X.rk) { const q = (ty, sd) => (m.event?.[ty] || []).find((o) => o.side === sd && okP(o.odds) && o.line_status !== 'suspended'), sh = q('spread', 'home'), sa = q('spread', 'away'), ov = q('total', 'over'), un = q('total', 'under'); X.rk = rk; X.m = x && y ? [x.odds, y.odds] : null; X.s = sh && sa && sh.value === -sa.value ? [sh.value, sh.odds, sa.odds] : null; X.t = ov && un && ov.value === un.value ? [ov.value, ov.odds, un.odds] : null; } }
        us.push({ id: g.id, home: h.full_name, away: a.full_name, start: g.start_time, us: Object.fromEntries(Object.entries(by).map(([b, v]) => [b, [v[0], v[1]]])) , alt }); } }
    lgs[sid] ||= await J(`${PIN}/sports/${sid}/leagues?all=false`, PH); const L = (lgs[sid] || []).find((x) => x.name === pn), mu = L && await J(`${PIN}/leagues/${L.id}/matchups`, PH), mk = L && await J(`${PIN}/leagues/${L.id}/markets/straight`, PH), pin = new Map();
    for (const m of mu || []) { if (m.type !== 'matchup' || m.parentId || m.isLive) continue; const h = (m.participants || []).find((x) => x.alignment === 'home'), a = (m.participants || []).find((x) => x.alignment === 'away'); if (h && a && !/\(.*(games|sets|corners)\)/i.test(h.name + a.name)) pin.set(m.id, { home: h.name, away: a.name, start: m.startTime }); }
    for (const q of mk || []) { const g = pin.get(q.matchupId); if (!g || q.period !== 0 || q.type !== 'moneyline' || q.status !== 'open') continue; const h = q.prices?.find((x) => x.designation === 'home'), a = q.prices?.find((x) => x.designation === 'away'); if (h && a && okP(h.price) && okP(a.price)) g.ml = [h.price, a.price]; }
    for (const q of mk || []) { const g = pin.get(q.matchupId); if (!g || q.period !== 0 || q.status !== 'open' || !['spread', 'total'].includes(q.type)) continue; const w = (d) => q.prices?.find((x) => x.designation === d), a = w(q.type === 'spread' ? 'home' : 'over'), b = w(q.type === 'spread' ? 'away' : 'under'); if (a && b && okP(a.price) && okP(b.price)) (g[q.type === 'spread' ? 'sp' : 'to'] ||= {})[a.points] = [a.price, b.price]; }
    const P = [...pin.values()].filter((g) => g.ml || g.sp || g.to); let n = 0; const used = new Set();
    for (const u of us) { if (used.has(u.id)) continue; used.add(u.id); const c = P.map((q) => Math.abs(new Date(q.start) - new Date(u.start)) > 3 * 3600e3 ? null : hit(q.home, u.home) && hit(q.away, u.away) ? [q, q.ml, 0] : hit(q.home, u.away) && hit(q.away, u.home) ? [q, q.ml && [q.ml[1], q.ml[0]], 1] : null).filter(Boolean); if (c.length !== 1) continue; n++; all.push({ lg: name, home: u.home, away: u.away, start: u.start, alt: u.alt, ml: c[0][1], sp: c[0][0].sp, to: c[0][0].to, flip: c[0][2] }); if (c[0][1]) games.push({ lg: name, home: u.home, away: u.away, start: u.start, pin: c[0][1], us: u.us }); }
    stat[name] = { us: used.size, pinnacle: P.length, matched: n };
  }
  let fp = {}; try { fp = JSON.parse(fs.readFileSync('fp_today.json', 'utf8')); } catch (e) { /* props are optional */ }
  const g = rank(games), p = props(fp.rows), books = {};
  for (const b of ['draftkings', 'fanduel', 'fanatics']) books[b] = { games: b === 'fanatics' ? [] : top(g[b], 3, 'game'), props: top(p[b], 3, 'player') };
  books.fanatics.any = [...(g.draftkings || []), ...(g.fanduel || [])].sort((a, b) => b.ev - a.ev).filter((x, i, v) => v.findIndex((y) => y.game === x.game) === i).slice(0, 3).map(({ price, book, ev, link, ...x }) => x);
  for (const b of ['draftkings', 'fanduel']) books[b].parlays = parlays(all, b);
  const ok = Object.values(stat).some((s) => s.matched > 0);
  fs.writeFileSync('boost_board.json', JSON.stringify({ schema: 'boost_v1', updated_at: new Date().toISOString(), ok, stat, books }, null, 1));
  console.log('BOOST', JSON.stringify(stat)); for (const b of ['draftkings', 'fanduel']) console.log('PARLAY', b, JSON.stringify(books[b].parlays)); for (const [b, v] of Object.entries(books)) for (const k of ['games', 'props', 'any']) for (const x of v[k] || []) console.log('BOOST', b, k, x.pick, '|', x.game, x.start, x.price, 'fair', x.p, 'ok to', x.ok_to, 'ev', x.ev);
}
if (import.meta.url === pathToFileURL(process.argv[1]).href) await main();
