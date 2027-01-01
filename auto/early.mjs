// EARLY TOTALS (user yes, Dec 25 2026: "Make the early check push real bets"): $15 half bets on men's college totals 2 to 7 days before the game. Own file, record and alert switch (auto/notify.json "early_alerts"); shown on Picks and in the Totals tab. NEVER places a bet.
// Same rule as night.mjs, only further ahead, and not proven at this distance: he chose to go live before a paper test.
// early_numbers.json (made each morning elsewhere) lists only games where neither team plays again before that game, so the numbers know as much as they did in the test.
// RULES (written before the first automatic bet): look about every 2 min (Dec 28, was 8), around the clock (Dec 28; was 6:45 AM-11:55 PM ET). Only an opener we truly saw appear (we had looked in the 12 minutes before) at DraftKings or FanDuel, no more than 60 minutes ago (or, if it appeared today before the numbers did, no more than 60 minutes after them), that qualifies AND still qualifies at that book on a live Odds API check
// (1 credit, max 4 a day, 20 from Jan 1 2027 (his yes Dec 28), max 2 tries a game, never below 3,000). Price -125 to +130; one bet per game across Early, Night-before and Morning; never the other side of a bet already given or ticked. STOP by itself once 30 graded bets have an average line value of 0 or less.
// A pick marked by_hand was added on his request, not by this rule: it is graded and shown, but left out of the record and the stop.
import fs from 'node:fs';
import { execSync } from 'node:child_process';
import { pushSend } from './push_lib.mjs';
import { find, choose, clash, record as rec0, grade } from './morning.mjs';
import { openerCap } from './credits.mjs';
import { etp, nextDay, free, pull, live, openFor, overnight } from './night.mjs';
const F = 'early_ledger.json', FS = 'early_seen.json', env = process.env, STAKE = 15, NAME = { draftkings: 'DraftKings', fanduel: 'FanDuel' }, BOOKS = Object.keys(NAME), MIN = 60e3;
const read = (f, d) => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch (e) { return d; } }, iso = (t) => new Date(t).toISOString(), ymd = (t) => { const e = etp(t); return e.year + e.month + e.day; };
export const record = (P) => rec0(P.filter((p) => !p.by_hand));
export const blank = () => ({ schema: 'early_v1', note: 'Early college totals, 2 to 7 days ahead. The app never places a bet.', picks: [], credits: {}, today: {}, seen: {}, looked: {} });
export const daysAhead = (now) => { let d = nextDay(ymd(now)); const o = []; for (let i = 0; i < 6; i++) o.push(d = nextDay(d)); return o; };
// One look at all six days. Returns {changed, made}: changed = worth saving, made = new bets to alert.
export async function look(led, now) {
  const today = ymd(now), D = daysAhead(now), N = read('early_numbers.json', {}); let changed = false; const made = [];
  if (led.today.day !== today) { led.today = { day: today, looks: 0, openers: 0, checks: 0 }; for (const k of Object.keys(led.seen)) if (led.seen[k].day <= today) delete led.seen[k]; for (const k of Object.keys(led.looked)) if (k <= today) delete led.looked[k]; for (const k of Object.keys(led.credits)) if (k < today) delete led.credits[k]; changed = true; }
  const T = led.today, fresh = ymd(N.made_at || 0) === today, G = fresh ? N.games || [] : []; T.numbers = fresh ? G.length : null; T.stopped = led.record?.stop || undefined; T.looks++; T.at = iso(now); T.lines = 0; let down = 0; const FR = {};
  for (const d of D) {
    const fr = await free(d); if (!fr) { down++; continue; } FR[d] = fr; const prev = led.looked[d] ? now - new Date(led.looked[d]) : null; led.looked[d] = iso(now);
    for (const g of fr) for (const q of Object.values(g.Q)) { T.lines++; const k = g.id + '|' + q.book; if (led.seen[k]) continue; led.seen[k] = { day: d, at: iso(now), caught: prev != null && prev <= 12 * MIN, home: g.home, away: g.away, t: g.t, ...q }; if (led.seen[k].caught) T.openers++; changed = true; }
  }
  if (down) T.err = 'free price feed did not answer'; else if (/feed/.test(T.err || '')) delete T.err;
  if (!fresh) { const e = etp(now); if (!down && +e.hour * 60 + +e.minute >= 480) T.err = "today's early numbers are not ready"; return { changed, made }; } if (/numbers/.test(T.err || '')) delete T.err;
  if (led.record?.stop) return { changed, made };
  T.tries = T.tries || {}; const want = [];
  for (const g of G) {
    if (!FR[g.d] || led.picks.some((p) => p.gid === g.id && (p.bet || p.block))) continue; const x = find(g, FR[g.d], (z) => z.home, (z) => z.away, (z) => z.t); if (!x) continue;
    const ok = BOOKS.filter((b) => { const o = led.seen[x.id + '|' + b]; return o?.caught && openFor(o, N, now) && x.Q[b] && choose(g, [o]) && choose(g, [x.Q[b]])?.side === choose(g, [o]).side; }), tr = T.tries[g.id] || { n: 0 };
    if (ok.length && tr.n < 2 && !(tr.at && now - new Date(tr.at) < 5 * MIN)) want.push({ g, ok, x, tr });
  }
  if (!want.length) return { changed, made };
  if (!pull()) { T.err = 'could not load your latest bets'; return { changed, made }; }
  const lv = await live(led, today, read('auto/notify.json', {}), openerCap(4, 20, now)); T.checks = led.credits[today] || 0; changed = true; if (lv.err) { T.err = lv.err; if (lv.err === 'price check failed') for (const w of want) T.tries[w.g.id] = { n: w.tr.n + 1, at: iso(now) }; return { changed, made }; } delete T.err;
  const ctx = { ev: [...(read('ev_ledger.json', {}).picks || []), ...(read('ev_pin_ledger.json', {}).picks || [])], argon: read('argon_ledger.json', {}).picks, checks: read('bet_checks.json', {}).checks };
  for (const { g, ok, x, tr } of want) {
    T.tries[g.id] = { n: tr.n + 1, at: iso(now) }; const y = find(g, lv.games, (z) => z.home, (z) => z.away, (z) => z.t), b = y && choose(g, y.Q.filter((q) => ok.includes(q.book)));
    if (!b) { (T.gone = T.gone || {})[g.id] = `${g.away} @ ${g.home}`; continue; } if (T.gone) delete T.gone[g.id]; const block = clash(g, b.side, ctx), o = led.seen[x.id + '|' + b.book];
    const p = { id: g.id + '_e', gid: g.id, day: g.d, commence_time: g.t, home: g.home, away: g.away, matchup: `${g.away} @ ${g.home}`, side: b.side, selection: (b.side === 'over' ? 'Over ' : 'Under ') + b.line, line: b.line, price: b.price, book: b.book, book_name: NAME[b.book], link: b.link, open_line: o.line, opened_at: o.at, worst_line: b.side === 'over' ? g.over_at : g.under_at, worst_price: -125, stake: STAKE, bet: !block, block: block || undefined, missing: g.missing || 0, overnight: overnight(o, N, now) || undefined, status: 'OPEN', logged_at: iso(now) };
    led.picks.push(p); if (p.bet) made.push(p);
  }
  return { changed, made };
}
export async function alert(made, now) {
  const n = read('auto/notify.json', {}), r = n.alerts === 'paused' || n.early_alerts === 'paused' ? 'alerts paused' : env.DRY ? 'dry: sent 1/1' : await pushSend({ title: n.title || 'Message', body: `Got ${made.length === 1 ? 'an early one' : made.length + ' early ones'}. Tap to see ${made.length === 1 ? 'it' : 'them'}.`, url: (n.app_url || 'https://random228967.github.io/Cbb-/') + '#morning' }), ok = /sent [1-9]/.test(r);
  for (const p of made) if (ok) { p.alerted_at = iso(now); delete p.alert_failed; } else p.alert_failed = r; console.log('alert:', r); if (!ok) console.log('::error::EARLY ALERT NOT DELIVERED:', r);
}
async function main(minutes, save) {
  const led = { ...blank(), ...read(F, {}), ...read(FS, {}) }, end = Date.now() + minutes * MIN; let ts = 0, dirty = true, tp = 0;
  const put = () => { led.record = record(led.picks); led.updated_at = iso(Date.now()); const { seen, looked, ...pub } = led; fs.writeFileSync(F, JSON.stringify(pub, null, 1)); fs.writeFileSync(FS, JSON.stringify({ looked, seen })); if (save) execSync('bash auto/early_save.sh', { stdio: 'inherit' }); ts = Date.now(); dirty = false; };
  await grade(led); led.record = record(led.picks);
  for (;;) {
    const s0 = Date.now(); if (s0 - tp > 10 * MIN) { pull(); tp = s0; } try { const r = await look(led, s0); dirty ||= r.changed; if (r.made.length) { put(); try { await alert(r.made, Date.now()); } catch (e) { for (const p of r.made) p.alert_failed = String(e.message).slice(0, 80); console.log('::error::EARLY ALERT NOT DELIVERED:', e.message); } put(); for (const p of r.made) console.log('BET', p.matchup, p.selection, p.price, p.book); } } catch (e) { console.log('look error', e.message); led.today.err = 'a check failed'; dirty = true; }
    const last = Date.now() + 2.5 * MIN >= end; if (last || (dirty && Date.now() - ts > 20 * MIN) || Date.now() - ts > 60 * MIN) put(); if (last) break; await new Promise((z) => setTimeout(z, Math.max(5000, 2 * MIN - (Date.now() - s0))));
  }
  console.log('early', JSON.stringify(led.today), 'record', JSON.stringify(led.record), 'openers seen', Object.keys(led.seen).length);
}
if (!env.TEST && /early\.mjs$/.test(process.argv[1] || '')) await main(Number(process.argv[2]) || 1, process.argv[3] === 'save');
