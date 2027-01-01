// NIGHT-BEFORE TOTALS (user yes, Dec 23 2026): full bets ($30; his yes Dec 28, was $15) on men's college totals at the opening number, the day before the game. Own file, record and alert switch (auto/notify.json "night_alerts"); shown on Picks and in the Totals tab. NEVER places a bet.
// night_numbers.json holds, per game tomorrow, the highest total worth an Over and the lowest worth an Under. Made each morning elsewhere; without a fresh file nothing is bet.
// RULES (written before the first bet): look every ~1 min (Dec 28, was 2), around the clock (Dec 28; was 6:45 AM-11:55 PM ET), at tomorrow's games on the free feed. Only an opener we truly saw appear (we had looked in the 10 minutes before) at DraftKings or FanDuel, no more than 60 minutes ago (or, if it appeared today before the numbers did, no more than 60 minutes after them), that qualifies AND still qualifies
// at that book on a live Odds API check (1 credit, max 6 a day, 30 from Jan 1 2027 (his yes Dec 28), max 2 tries a game, never below 3,000). Price -125 to +130; one bet per game (blocks the morning bet too); never the other side of a bet already given or ticked. STOP by itself once 30 graded bets have an average line value of 0 or less.
import fs from 'node:fs';
import { execSync } from 'node:child_process';
import { pushSend } from './push_lib.mjs';
import { find, choose, clash, record, grade, J } from './morning.mjs';
import { balance, BET_FLOOR, comma, openerCap } from './credits.mjs';
const F = 'night_ledger.json', FS = 'night_seen.json', env = process.env, STAKE = 30, NAME = { draftkings: 'DraftKings', fanduel: 'FanDuel' }, BOOKS = Object.keys(NAME), MIN = 60e3;
const read = (f, d) => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch (e) { return d; } }, iso = (t) => new Date(t).toISOString();
export const etp = (t) => Object.fromEntries(new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(new Date(t)).map((x) => [x.type, x.value]));
const ymd = (t) => { const e = etp(t); return e.year + e.month + e.day; };
export const nextDay = (d) => new Date(Date.UTC(+d.slice(0, 4), +d.slice(4, 6) - 1, +d.slice(6)) + 86400e3).toISOString().slice(0, 10).replace(/-/g, '');
export const blank = () => ({ schema: 'night_v1', note: 'Night-before college totals. The app never places a bet.', picks: [], credits: {}, today: {}, seen: {} });
export async function free(d) {
  const j = await J(`https://api.actionnetwork.com/web/v2/scoreboard/ncaab?period=game&division=D1&bookIds=68,69,1968&date=${d}`); if (!j) return null;
  return (j.games || []).filter((g) => g.status == null || g.status === 'scheduled').map((g) => { const T = Object.fromEntries((g.teams || []).map((t) => [t.id, t.full_name])), Q = {};
    for (const [k, book] of [['68', 'draftkings'], ['69', 'fanduel'], ['1968', 'fanduel']]) { const S = Object.fromEntries((g.markets?.[k]?.event?.total || []).filter((x) => !x.is_live && !x.is_alt_market && x.value != null).map((x) => [x.side, x])); if (S.over && S.under && S.over.value === S.under.value) Q[book] = { book, line: Number(S.over.value), over: S.over.odds, under: S.under.odds }; }
    return { id: String(g.id), home: T[g.home_team_id], away: T[g.away_team_id], t: g.start_time, Q }; });
}
// newest bets, checkmarks, switches and numbers from GitHub (this job runs for hours, so its checkout goes stale)
export const FRESH = ['ev_ledger.json', 'ev_pin_ledger.json', 'argon_ledger.json', 'bet_checks.json', 'night_numbers.json', 'early_numbers.json', 'auto/notify.json'];
export function pull() { if (env.TEST) return true; try { execSync('git fetch -q --depth 1 origin main', { timeout: 60000 }); for (const f of [...FRESH, /early\.mjs$/.test(process.argv[1] || '') ? 'night_ledger.json' : 'early_ledger.json']) try { execSync(`git checkout -q FETCH_HEAD -- ${f}`, { stdio: 'ignore' }); } catch (e) { /* file not there yet */ } return true; } catch (e) { console.log('refresh failed', String(e.message).slice(0, 100)); return false; } }
export async function live(led, today, notify, cap = 6) {
  const c = led.credits[today] || 0;
  if (!env.ODDS_API_KEY) return { err: 'no key' }; if (notify.odds_api === 'off') return { err: 'Odds API is switched off' }; if (c >= cap) return { err: 'daily check limit reached' }; const left = (await balance()) ?? Math.min(...[read('ev_ledger.json', {}).credits_left, led.credits_left].filter(Number.isFinite)); if (left <= BET_FLOOR + 10) return { err: `credits are at the ${comma(BET_FLOOR)} floor` };
  try { led.credits[today] = c + 1; const r = await fetch(`https://api.the-odds-api.com/v4/sports/basketball_ncaab/odds/?apiKey=${encodeURIComponent(env.ODDS_API_KEY)}&markets=totals&bookmakers=${BOOKS.join(',')}&oddsFormat=american&includeLinks=true`, { signal: AbortSignal.timeout(25000) }); const rem = Number(r.headers.get('x-requests-remaining') ?? NaN); if (Number.isFinite(rem)) led.credits_left = rem; console.log('live check HTTP', r.status, 'credits left', rem); if (!r.ok) return { err: 'price check failed' };
    return { games: (await r.json()).map((g) => ({ home: g.home_team, away: g.away_team, t: g.commence_time, Q: (g.bookmakers || []).filter((b) => BOOKS.includes(b.key)).map((b) => { const m = (b.markets || []).find((x) => x.key === 'totals') || {}, o = (n) => (m.outcomes || []).find((x) => x.name === n) || {}, a = o('Over'), u = o('Under'); return { book: b.key, line: Number(a.point), over: a.price, under: u.point === a.point ? u.price : NaN, ol: a.link || m.link || b.link, ul: u.link || m.link || b.link }; }).filter((q) => Number.isFinite(q.line)) })) };
  } catch (e) { return { err: 'price check failed' }; }
}
// Dec 28 2026 (his request: close the overnight gap): a line we saw appear today BEFORE that day's numbers existed gets its 60 minutes from when the numbers arrived. Such picks are marked overnight.
export const overnight = (o, N, now) => new Date(o.at) < new Date(N.made_at) && ymd(new Date(o.at).getTime()) === ymd(now);
export const openFor = (o, N, now) => now - new Date(o.at) <= 60 * MIN || (overnight(o, N, now) && now - new Date(N.made_at) <= 60 * MIN);
// One look. Returns {changed, made}: changed = worth saving, made = new bets to alert.
export async function look(led, now) {
  const today = ymd(now), day = nextDay(today), N = read('night_numbers.json', {}), notify = read('auto/notify.json', {}); let changed = false; const made = [];
  if (led.today.day !== day) { led.today = { day, looks: 0, openers: 0, checks: 0 }; led.looked = null; for (const k of Object.keys(led.seen)) if (led.seen[k].day < today) delete led.seen[k]; for (const k of Object.keys(led.credits)) if (k < today) delete led.credits[k]; changed = true; }
  const T = led.today, fresh = N.day === day && ymd(N.made_at || 0) === today; T.numbers = fresh ? N.games.length : null; T.stopped = led.record?.stop || undefined;
  const fr = await free(day); if (!fr) { T.err = 'free price feed did not answer'; return { changed, made }; } if (/feed/.test(T.err || '')) delete T.err;
  const prev = led.looked ? now - new Date(led.looked) : null; T.looks++; T.at = iso(now); led.looked = iso(now); T.games = fr.length;
  for (const g of fr) for (const q of Object.values(g.Q)) { const k = g.id + '|' + q.book; if (led.seen[k]) continue; led.seen[k] = { day, at: iso(now), caught: prev != null && prev <= 10 * MIN, home: g.home, away: g.away, t: g.t, ...q }; if (led.seen[k].caught) T.openers++; changed = true; }
  if (!fresh) { const e = etp(now); if (+e.hour * 60 + +e.minute >= 480) T.err = "tomorrow's numbers are not ready"; return { changed, made }; } if (/numbers/.test(T.err || '')) delete T.err;
  if (led.record?.stop) return { changed, made };
  T.tries = T.tries || {}; const want = [], NC = read('bet_checks.json', {}).checks || {}, early = (read('early_ledger.json', {}).picks || []).filter((p) => p.bet && (NC['early|' + p.id]?.placed_at || !NC['early|' + p.id]?.missing_at));   // Dec 25: one bet per game, so an early bet blocks the night-before one
  for (const g of N.games) {
    if (early.some((p) => p.gid === g.id) || led.picks.some((p) => p.gid === g.id && (p.bet || p.block))) continue; const x = find(g, fr, (z) => z.home, (z) => z.away, (z) => z.t); if (!x) continue;
    const ok = BOOKS.filter((b) => { const o = led.seen[x.id + '|' + b]; return o?.caught && openFor(o, N, now) && x.Q[b] && choose(g, [o]) && choose(g, [x.Q[b]])?.side === choose(g, [o]).side; }), tr = T.tries[g.id] || { n: 0 };
    if (ok.length && tr.n < 2 && !(tr.at && now - new Date(tr.at) < 5 * MIN)) want.push({ g, ok, x, tr });
  }
  if (!want.length) return { changed, made };
  if (!pull()) { T.err = 'could not load your latest bets'; return { changed, made }; }
  const lv = await live(led, today, read('auto/notify.json', {}), openerCap(6, 30, now)); T.checks = led.credits[today] || 0; changed = true; if (lv.err) { T.err = lv.err; if (lv.err === 'price check failed') for (const w of want) T.tries[w.g.id] = { n: w.tr.n + 1, at: iso(now) }; return { changed, made }; } delete T.err;
  const ctx = { ev: [...(read('ev_ledger.json', {}).picks || []), ...(read('ev_pin_ledger.json', {}).picks || [])],   /* Dec 25 fix: bets found only by the Pinnacle method count too */ argon: read('argon_ledger.json', {}).picks, checks: read('bet_checks.json', {}).checks };
  for (const { g, ok, x, tr } of want) {
    T.tries[g.id] = { n: tr.n + 1, at: iso(now) }; const y = find(g, lv.games, (z) => z.home, (z) => z.away, (z) => z.t), b = y && choose(g, y.Q.filter((q) => ok.includes(q.book)));
    if (!b) { (T.gone = T.gone || {})[g.id] = `${g.away} @ ${g.home}`; continue; } if (T.gone) delete T.gone[g.id]; const block = clash(g, b.side, ctx), o = led.seen[x.id + '|' + b.book];
    const p = { id: g.id + '_n', gid: g.id, day, commence_time: g.t, home: g.home, away: g.away, matchup: `${g.away} @ ${g.home}`, side: b.side, selection: (b.side === 'over' ? 'Over ' : 'Under ') + b.line, line: b.line, price: b.price, book: b.book, book_name: NAME[b.book], link: b.link, open_line: o.line, opened_at: o.at, worst_line: b.side === 'over' ? g.over_at : g.under_at, worst_price: -125, stake: STAKE, bet: !block, block: block || undefined, missing: g.missing || 0, overnight: overnight(o, N, now) || undefined, status: 'OPEN', logged_at: iso(now) };
    led.picks.push(p); if (p.bet) made.push(p);
  }
  return { changed, made };
}
export async function alert(made, now) {
  const n = read('auto/notify.json', {}), r = n.alerts === 'paused' || n.night_alerts === 'paused' ? 'alerts paused' : env.DRY ? 'dry: sent 1/1' : await pushSend({ title: n.title || 'Message', body: `Got ${made.length === 1 ? 'one' : made.length} for tomorrow. Tap to see ${made.length === 1 ? 'it' : 'them'}.`, url: (n.app_url || 'https://random228967.github.io/Cbb-/') + '#night' }), ok = /sent [1-9]/.test(r);
  for (const p of made) if (ok) p.alerted_at = iso(now); else p.alert_failed = r; console.log('alert:', r); if (!ok) console.log('::error::NIGHT ALERT NOT DELIVERED:', r);
}
async function main(minutes, save) {
  const led = { ...blank(), ...read(F, {}), ...read(FS, {}) }, end = Date.now() + minutes * MIN; let ts = 0, dirty = true, tp = 0;
  const put = () => { led.record = record(led.picks); led.updated_at = iso(Date.now()); const { seen, looked, ...pub } = led; fs.writeFileSync(F, JSON.stringify(pub, null, 1)); fs.writeFileSync(FS, JSON.stringify({ looked, seen })); if (save) execSync('bash auto/night_save.sh', { stdio: 'inherit' }); ts = Date.now(); dirty = false; };
  await grade(led); led.record = record(led.picks);
  for (;;) {
    const s0 = Date.now(); if (s0 - tp > 10 * MIN) { pull(); tp = s0; } try { const r = await look(led, s0); dirty ||= r.changed; if (r.made.length) { put(); try { await alert(r.made, Date.now()); } catch (e) { for (const p of r.made) p.alert_failed = String(e.message).slice(0, 80); console.log('::error::NIGHT ALERT NOT DELIVERED:', e.message); } put(); for (const p of r.made) console.log('BET', p.matchup, p.selection, p.price, p.book); } } catch (e) { console.log('look error', e.message); led.today.err = 'a check failed'; dirty = true; }
    const last = Date.now() + 65e3 >= end; if (last || (dirty && Date.now() - ts > 20 * MIN) || Date.now() - ts > 60 * MIN) put(); if (last) break; await new Promise((z) => setTimeout(z, Math.max(5000, 60e3 - (Date.now() - s0))));
  }
  console.log('night', JSON.stringify(led.today), 'record', JSON.stringify(led.record), 'openers seen', Object.keys(led.seen).length);
}
if (!env.TEST && /night\.mjs$/.test(process.argv[1] || '')) await main(Number(process.argv[2]) || 1, process.argv[3] === 'save');
