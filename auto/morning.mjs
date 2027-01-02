// MORNING TOTALS (user yes, Dec 23 2026): full bets ($30; his yes Dec 28, was $15) on men's college totals. Own file, own record, own tab, own alert switch (auto/notify.json "morning_alerts"). NEVER places a bet.
// morning_numbers.json holds, per game, the highest total worth an Over and the lowest worth an Under. It is made fresh each morning elsewhere; without a fresh file nothing runs.
// RULES (written before the first bet): ONE look a day on game day, at 7:15 AM ET or the first try after it that has fresh numbers and prices, never after 9:55 AM (his yes, Dec 28; was every ~10 min from 9:30 to 11:30. In 2,067 past games the first look won and later re-checks lost); DraftKings, FanDuel or Fanatics; price -125 to +130; a live Odds API check must show the number (1 credit, max 4 a day, never below 3,000);
// one bet per game; never the other side of a bet already given or ticked, and no second bet on the same side; 15+ min before tip. STOP by itself once 30 graded bets have an average line value of 0 or less.
import fs from 'node:fs';
import { pushSend } from './push_lib.mjs';
import { balance, BET_FLOOR, comma } from './credits.mjs';
const F = 'morning_ledger.json', read = (f, d) => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch (e) { return d; } }, env = process.env;
const NOW = env.NOW ? new Date(env.NOW).getTime() : Date.now(), iso = (t = NOW) => new Date(t).toISOString(), NOTIFY = read('auto/notify.json', {}), DRY = !!env.DRY;
const etp = (t) => Object.fromEntries(new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(new Date(t)).map((x) => [x.type, x.value]));
const E = etp(NOW), day = E.year + E.month + E.day, min = Number(E.hour) * 60 + Number(E.minute), STAKE = 30, FROM = 435, TO = 595, BOOKS = ['draftkings', 'fanduel', 'fanatics'], NAME = { draftkings: 'DraftKings', fanduel: 'FanDuel', fanatics: 'Fanatics' };
// Jan 1 2027 bug fix: these schools have two spellings too different to match (feed name / ESPN name), so their games were never looked at. Both spellings become one.
const ALIAS = [[/^(n\.?c\.? state|north carolina state)\b/, 'ncstate'], [/^(uconn|connecticut)\b/, 'uconn'], [/^(liu|long island university|long island)\b/, 'liu'], [/^(njit|n\.j\.i\.t\.?)(?= |$)/, 'njit'], [/^(smu|southern methodist)\b/, 'smu'], [/^(usc upstate|south carolina upstate)\b/, 'uscupstate'], [/^(ualbany|university at albany|albany)\b/, 'ualbany']];
const same = (s) => { const k = s.trim(); for (const [r, n] of ALIAS) if (r.test(k)) return k.replace(r, n); return k; };
export const toks = (x) => new Set(same(String(x || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()).replace(/&/g, ' and ').replace(/'/g, '').replace(/\buniversity\b/g, ' ').replace(/\b(state|saint)\b/g, 'st').replace(/[^a-z0-9 ]/g, ' ').split(/\s+/).filter(Boolean));
const sim = (a, b) => { const n = [...a].filter((x) => b.has(x)).length; return n / Math.max(1, new Set([...a, ...b]).size); };
export function find(g, L, h, a, t) {   // best game in list L for our game g (either home/away order)
  let best = null; for (const x of L) { if (Math.abs(new Date(t(x)) - new Date(g.t)) > 3 * 3600e3) continue; for (const [p, q] of [[h(x), a(x)], [a(x), h(x)]]) { const u = sim(toks(g.home), toks(p)), v = sim(toks(g.away), toks(q)); if (Math.min(u, v) >= 0.5 && (!best || u + v > best.s)) best = { s: u + v, x }; } } return best && best.x;
}
export const okPrice = (p) => Number.isFinite(p) && p >= -125 && p <= 130;
export function choose(g, Q) {   // Q = [{book, line, over, under, ol, ul}] -> best bet or null
  let b = null; for (const q of Q) for (const [side, gap, price, link] of [['over', g.over_at - q.line, q.over, q.ol], ['under', q.line - g.under_at, q.under, q.ul]]) if (gap >= 0 && okPrice(price) && (!b || gap > b.gap || (gap === b.gap && price > b.price))) b = { side, gap, price, book: q.book, line: q.line, link: link || null }; return b;
}
export function clash(g, side, L) {   // bets already given or ticked on the same total
  const ck = L.checks || {}, out = [];
  const add = (p, key, on) => { if (!on || !find(g, [p], (x) => x.home, (x) => x.away, (x) => x.commence_time)) return; out.push(String(p.side).toLowerCase() === side ? 'same' : 'other'); };
  for (const p of L.ev || []) if (p.league === 'NCAAB' && p.mk === 't') { const c = ck['ev|' + String(p.pick_id).replace(/^evp?_/, '')] || {}; add(p, 0, c.placed_at || (p.bet === true && !c.missing_at)); }
  for (const p of L.argon || []) if (p.mk === 't' && !p.old) { const c = ck['argon|' + p.id] || {}; add(p, 0, c.placed_at); }   // Dec 26: ARGON is tracking only, so only one the user really placed can block a totals bet
  return out.includes('other') ? 'You already have the other side of this total' : out.includes('same') ? 'You already have this bet from another tab' : null;
}
const dec = (o) => 1 + (o > 0 ? o / 100 : 100 / -o);
export function record(P) {
  const G = P.filter((p) => p.bet && ['WIN', 'LOSS', 'PUSH'].includes(p.status)), v = G.map((p) => p.clv).filter(Number.isFinite), n = v.length, m = n ? v.reduce((a, b) => a + b, 0) / n : null, se = n > 1 ? Math.sqrt(v.reduce((a, b) => a + (b - m) ** 2, 0) / (n - 1) / n) : null, r2 = (x) => x == null ? null : Math.round(x * 100) / 100;
  return { w: G.filter((p) => p.status === 'WIN').length, l: G.filter((p) => p.status === 'LOSS').length, usd: r2(G.reduce((a, p) => a + p.pnl * (p.stake || 15), 0)), n: G.length, value: r2(m), lo: r2(se == null ? null : m - 1.645 * se), hi: r2(se == null ? null : m + 1.645 * se), stop: G.length >= 30 && m != null && m <= 0 };
}
export const J = async (u) => { for (let i = 0; i < 3; i++) { try { const r = await fetch(u, { headers: { 'user-agent': 'Mozilla/5.0', accept: 'application/json' }, signal: AbortSignal.timeout(20000) }); if (r.ok) return r.json(); } catch (e) { /* retry */ } await new Promise((z) => setTimeout(z, 1200)); } return null; };
async function free() {   // free feed: DraftKings and FanDuel totals now
  const j = await J(`https://api.actionnetwork.com/web/v2/scoreboard/ncaab?period=game&division=D1&bookIds=68,69,1968&date=${day}`); if (!j) return null;
  return (j.games || []).filter((g) => g.status == null || g.status === 'scheduled').map((g) => { const T = Object.fromEntries((g.teams || []).map((t) => [t.id, t.full_name])), Q = [];
    for (const [k, book] of [['68', 'draftkings'], ['69', 'fanduel'], ['1968', 'fanduel']]) { const S = Object.fromEntries((g.markets?.[k]?.event?.total || []).filter((x) => !x.is_live && !x.is_alt_market && x.value != null).map((x) => [x.side, x])); if (S.over && S.under && S.over.value === S.under.value) Q.push({ book, line: Number(S.over.value), over: S.over.odds, under: S.under.odds }); }
    return { home: T[g.home_team_id], away: T[g.away_team_id], t: g.start_time, Q }; });
}
async function live(led) {   // Odds API: one call covers every game
  const c = led.credits[day] || 0;
  if (!env.ODDS_API_KEY) return { err: 'no key' }; if (NOTIFY.odds_api === 'off') return { err: 'Odds API is switched off' }; if (c >= 4) return { err: 'daily check limit reached' }; const left = (await balance()) ?? read('ev_ledger.json', {}).credits_left; if (Number.isFinite(left) && left <= BET_FLOOR + 10) return { err: `credits are at the ${comma(BET_FLOOR)} floor` };
  try { const r = await fetch(`https://api.the-odds-api.com/v4/sports/basketball_ncaab/odds/?apiKey=${encodeURIComponent(env.ODDS_API_KEY)}&markets=totals&bookmakers=${BOOKS.join(',')}&oddsFormat=american&includeLinks=true`, { signal: AbortSignal.timeout(25000) }); led.credits[day] = c + 1; console.log('live check HTTP', r.status, 'credits left', r.headers.get('x-requests-remaining')); if (!r.ok) return { err: 'price check failed' };
    return { games: (await r.json()).map((g) => ({ home: g.home_team, away: g.away_team, t: g.commence_time, Q: (g.bookmakers || []).filter((b) => BOOKS.includes(b.key)).map((b) => { const m = (b.markets || []).find((x) => x.key === 'totals') || {}, o = (n) => (m.outcomes || []).find((x) => x.name === n) || {}, a = o('Over'), u = o('Under'); return { book: b.key, line: Number(a.point), over: a.price, under: u.point === a.point ? u.price : NaN, ol: a.link || m.link || b.link, ul: u.link || m.link || b.link }; }).filter((q) => Number.isFinite(q.line)) })) };
  } catch (e) { return { err: 'price check failed' }; }
}
export async function grade(led) {
  const LW = Object.values(read('line_watch.json', { games: {} }).games || {}).filter((x) => x.lg === 'M'), D = {};
  for (const p of led.picks) if (p.status === 'OPEN' && NOW - new Date(p.commence_time) > 2 * 3600e3) {
    const w = find({ t: p.commence_time, home: p.home, away: p.away }, LW, (x) => x.h, (x) => x.a, (x) => x.t), c = w?.bk?.[p.book]?.t?.cur?.[0] ?? w?.bk?.draftkings?.t?.cur?.[0]; if (Number.isFinite(c)) { p.close = c; p.clv = (p.side === 'over' ? 1 : -1) * (c - p.line); }
    D[p.day] = D[p.day] || await J(`https://site.api.espn.com/apis/site/v2/sports/basketball/mens-college-basketball/scoreboard?dates=${p.day}&groups=50&limit=500`); const e = (D[p.day]?.events || []).find((x) => x.id === p.gid), st = e?.competitions?.[0]?.status?.type;
    if (!st?.completed) { if (/CANCEL|POSTPON/.test(st?.name || '') || NOW - new Date(p.commence_time) > 4 * 86400e3) { p.status = 'VOID'; p.pnl = 0; } continue; }
    const s = e.competitions[0].competitors.map((x) => Number(x.score)), tot = s[0] + s[1], d = (p.side === 'over' ? 1 : -1) * (tot - p.line); p.score = e.competitions[0].competitors.map((x) => x.team.location + ' ' + x.score).reverse().join(', '); p.status = d > 0 ? 'WIN' : d < 0 ? 'LOSS' : 'PUSH'; p.pnl = d > 0 ? Math.round((dec(p.price) - 1) * 1000) / 1000 : d < 0 ? -1 : 0; p.graded_at = iso();
  }
}
export async function main() {
  const led = read(F, { schema: 'morning_v1', note: 'Morning college totals. The app never places a bet.', picks: [], credits: {}, today: {} }), N = read('morning_numbers.json', {}); await grade(led); led.record = record(led.picks);
  const fresh = N.day === day && etp(N.made_at).year + etp(N.made_at).month + etp(N.made_at).day === day; if (led.today.day !== day) led.today = { day, checks: 0, looked: false }; const T = led.today; T.numbers = fresh ? N.games.length : null; T.stopped = led.record.stop || undefined;
  if (min >= FROM && min <= TO && fresh && !led.record.stop && !T.looked) {
    const NC = read('bet_checks.json', {}).checks || {}, night = (read('night_ledger.json', {}).picks || []).filter((p) => p.bet && (NC['night|' + p.id]?.placed_at || !NC['night|' + p.id]?.missing_at)).concat((read('early_ledger.json', {}).picks || []).filter((p) => p.bet && (NC['early|' + p.id]?.placed_at || !NC['early|' + p.id]?.missing_at)));   // Dec 23: one bet per game, so a night-before bet blocks the morning one
    const up = N.games.filter((g) => new Date(g.t) - NOW > 15 * 60e3 && !night.some((p) => p.gid === g.id) && !led.picks.some((p) => p.gid === g.id && p.bet)), fr = await free();
    if (!fr) T.err = 'free price feed did not answer'; else {
      delete T.err; T.checks++; T.at = iso(); const near = up.map((g) => { const x = find(g, fr, (z) => z.home, (z) => z.away, (z) => z.t); return x && choose(g, x.Q) ? g : null; }).filter(Boolean); T.priced = up.filter((g) => find(g, fr, (z) => z.home, (z) => z.away, (z) => z.t)?.Q.length).length; T.near = near.length; if (!near.length) T.looked = true;   // Dec 28: one look a day; a look that failed is tried again
      if (near.length) { const lv = await live(led); if (lv.err) T.err = lv.err; else { T.looked = true; const made = [], ctx = { ev: [...(read('ev_ledger.json', {}).picks || []), ...(read('ev_pin_ledger.json', {}).picks || [])],   /* Dec 25 fix: bets found only by the Pinnacle method count too */ argon: read('argon_ledger.json', {}).picks, checks: read('bet_checks.json', {}).checks };
        for (const g of near) { const x = find(g, lv.games, (z) => z.home, (z) => z.away, (z) => z.t), b = x && choose(g, x.Q), old = led.picks.find((p) => p.gid === g.id);
          if (!b) { (T.gone = T.gone || {})[g.id] = `${g.away} @ ${g.home}`; continue; } if (T.gone) delete T.gone[g.id]; const block = clash(g, b.side, ctx); if (old) { if (block) continue; led.picks.splice(led.picks.indexOf(old), 1); }
          const p = { id: g.id + '_t', gid: g.id, day, commence_time: g.t, home: g.home, away: g.away, matchup: `${g.away} @ ${g.home}`, side: b.side, selection: (b.side === 'over' ? 'Over ' : 'Under ') + b.line, line: b.line, price: b.price, book: b.book, book_name: NAME[b.book], link: b.link, worst_line: b.side === 'over' ? g.over_at : g.under_at, worst_price: -125, stake: STAKE, bet: !block, block: block || undefined, missing: g.missing || 0, note: g.note || '', status: 'OPEN', logged_at: iso() }; led.picks.push(p); if (p.bet) made.push(p); }
        if (made.length) { const r = NOTIFY.alerts === 'paused' || NOTIFY.morning_alerts === 'paused' ? 'alerts paused' : DRY ? 'dry: sent 1/1' : await pushSend({ title: NOTIFY.title || 'Message', body: `Got ${made.length === 1 ? 'one' : made.length} this morning. Tap to see ${made.length === 1 ? 'it' : 'them'}.`, url: (NOTIFY.app_url || 'https://random228967.github.io/Cbb-/') + '#morning' }), ok = /sent [1-9]/.test(r); for (const p of made) if (ok) p.alerted_at = iso(); else p.alert_failed = r; console.log('alert:', r); if (!ok) console.log('::error::MORNING ALERT NOT DELIVERED:', r); } } }
    }
  } else if (min >= FROM && min <= TO && !fresh) { T.err = "today's numbers are not ready"; console.log('::warning::no fresh numbers for', day); }
  led.updated_at = iso(); fs.writeFileSync(F, JSON.stringify(led, null, 1)); console.log('morning', JSON.stringify(led.today), 'record', JSON.stringify(led.record), 'open', led.picks.filter((p) => p.status === 'OPEN').map((p) => p.matchup + ' ' + p.selection + ' ' + p.price + ' ' + p.book + (p.bet ? '' : ' [no bet: ' + p.block + ']')));
}
if (!env.TEST && /morning\.mjs$/.test(process.argv[1] || '')) await main();
