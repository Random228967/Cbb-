// REMINDER (his yes, Jan 2 2027): about 4 minutes after a real bet's alert, if he has ticked nothing, one more alert goes out, but only if a live check shows the bet is still there. NEVER places a bet.
// Runs at the end of every scanner pass (about every 1.5 minutes, 6:58 AM - 11:45 PM ET), so it lands 4 to 7 minutes after the first alert. Changes no bet, rule, stake or record.
// RULES: once per bet, ever. Only 4 to 15 minutes after a DELIVERED alert. Not if he ticked "I placed this bet" or "Line wasn't there", has another bet on that game or player, got a skip alert, or tip is within 10 minutes.
//  Still a bet = the same test as auto/line_back.mjs (edge, worst line, price limit, injury list). Price gone = no reminder. No live check possible (credits, switch) = no reminder.
// COVERS scanner bets, NFL wind and NHL goalies, morning / night-before / early totals and NBA props. NOT boosts: their lines are not in our price feeds, so the price cannot be checked.
// COST: 1 credit a bet checked, at most 15 a day, never below the usual floors. Pause: "remind_alerts": "paused" in auto/notify.json. remind.json = what was checked and sent.
import fs from 'node:fs';
import { watched, taken, quotes, fits, shape, board, match, propOffer, injuryHold, save } from './line_back.mjs';
import { balance, BET_FLOOR, PROP_FLOOR } from './credits.mjs';
import { fpPaper } from './bet_rules.mjs';
import { pushSend } from './push_lib.mjs';
const MIN = 60e3, env = process.env, iso = (t) => new Date(t).toISOString(), read = (f, d) => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch (e) { return d; } };
export const FROM = 4 * MIN, TO = 15 * MIN, CAP = 15, MINE = 'draftkings,fanduel,fanatics';
const OA = { NCAAB: 'basketball_ncaab', NBA: 'basketball_nba', NHL: 'icehockey_nhl', NFL: 'americanfootball_nfl', NCAAF: 'americanfootball_ncaaf', WNBA: 'basketball_wnba', MLB: 'baseball_mlb' }, OAM = { s: 'spreads', t: 'totals', m: 'h2h' };
const dayOf = (t) => new Date(t).toLocaleDateString('en-CA', { timeZone: 'America/New_York' });
// bets alerted 4 to 15 minutes ago -> { key: alert time }
export function alerted(D, now) {
  const A = {}, add = (k, t) => { const a = now - new Date(t); if (t && a >= FROM && a <= TO) A[k] = t; }, skip = new Set();
  for (const p of [...(D.ev || []), ...(D.pin || [])]) { const k = 'ev|' + String(p.pick_id).replace(/^evp?_/, ''); if (p.skip_alerted_at) skip.add(k); if (p.bet && p.status === 'OPEN') add(k, p.alerted_at); }
  for (const p of D.live || []) if (p.bet && p.status === 'OPEN') add('ev|' + p.pick_id, p.alerted_at);
  for (const s of ['morning', 'night', 'early']) for (const p of D[s] || []) if (p.bet && p.status === 'OPEN') add(`${s}|${p.id}`, p.alerted_at);
  for (const r of D.props || []) if (r.bet_state === 'now' && !r.paper_only && r.sport !== 'NFL' && (D.sent || []).includes(`${r.player}|${r.mk}|${r.side}|${r.line}`)) add(['fp', r.event_id, r.player, r.side, r.line, r.mk].join('|'), r.bet_now_at);
  for (const k of skip) delete A[k]; return A;
}
// io: {odds(url) -> {ok, j, last}, left() -> credits, injuries()}. Returns the keys worth a reminder
export async function look({ checks, D, st, now, notify = {}, io }) {
  const day = dayOf(now), go = []; let changed = false, left, espn; st.seen ||= {}; if (st.day !== day) { st.day = day; st.credits = 0; for (const [k, v] of Object.entries(st.seen)) if (now - new Date(v.at) > 2 * 864e5) delete st.seen[k]; changed = true; }
  const A = alerted(D, now), fake = {};
  for (const [k, t] of Object.entries(A)) if (!st.seen[k] && !checks[k]?.placed_at && !checks[k]?.missing_at) fake[k] = { missing_at: t, row: k.startsWith('fp|') ? (D.props || []).find((r) => ['fp', r.event_id, r.player, r.side, r.line, r.mk].join('|') === k) : undefined };
  const items = watched(fake, D, now).filter((x) => x.kind !== 'prop' || !fpPaper(notify)), C = {}, mark = (it, r) => { st.seen[it.key] = { at: iso(now), r }; changed = true; };
  const pay = async (prop, u) => { if (u in C) return C[u]; if (!io.odds || notify.odds_api === 'off' || st.credits >= CAP) return null; if (left === undefined) left = await io.left(); if (left == null || left <= (prop ? PROP_FLOOR : BET_FLOOR) + 10) return null;
    const r = await io.odds(u); st.credits += r.last ?? 1; left -= r.last ?? 1; changed = true; return (C[u] = r.ok ? r.j : null); }, K = `apiKey=${encodeURIComponent(env.ODDS_API_KEY || '')}&oddsFormat=american`;
  for (const it of items) {
    if (taken(it, checks, D)) { mark(it, 'other bet'); continue; }
    if (it.kind === 'prop') {
      const j = await pay(true, `https://api.the-odds-api.com/v4/sports/basketball_nba/events/${encodeURIComponent(it.ev)}/odds?${K}&bookmakers=${MINE},betmgm,williamhill_us,betrivers,espnbet&markets=${it.mk}`); if (!j) continue;
      const o = propOffer(it, j, D.props || [], now); if (!o.row) { mark(it, 'gone'); continue; } if (espn === undefined) espn = await io.injuries(); if (injuryHold(it, D.props || [], espn)) { mark(it, 'injury'); continue; }
    } else {
      if (!OA[it.lg]) continue; const j = await pay(false, `https://api.the-odds-api.com/v4/sports/${OA[it.lg]}/odds/?${K}&bookmakers=${MINE}&markets=${OAM[it.mk]}`); if (!j) continue;
      const y = match(it, shape(j, it.mk)), Q = y ? quotes(it, y) : {}; let all = Q;
      if (it.kind === 'ev' && it.fair == null) { const F = await board(it.lg, dayOf(it.t).replace(/-/g, '')), x = F && match(it, F); if (x) all = { ...quotes(it, x), ...Q }; }   // no Pinnacle price: compared with the other books, as in the scanner
      if (!fits(it, Q, all).length) { mark(it, 'gone'); continue; }
    }
    mark(it, 'sent'); go.push(it.key);
  }
  return { go, changed, items };
}
export const text = (n, now) => `${n === 1 ? 'One is' : n + ' are'} still there and not marked (sent ${new Date(now).toLocaleTimeString('en-US', { timeZone: 'America/New_York', hour: 'numeric', minute: '2-digit' })}). Already got ${n === 1 ? 'it' : 'them'}? Just mark ${n === 1 ? 'it' : 'them'}.`;
export async function main({ ev, pin } = {}) {
  const now = Date.now(), notify = read('auto/notify.json', {}); if (notify.alerts === 'paused' || notify.remind_alerts !== 'on') return;
  const P = (f) => read(f, {}).picks || [], FA = read('fp_ledger.json', {}).fp_alerted || {}, D = { ev: ev || P('ev_ledger.json'), pin: pin || P('ev_pin_ledger.json'), live: P('live_tests_ledger.json'), morning: P('morning_ledger.json'), night: P('night_ledger.json'), early: P('early_ledger.json'), props: read('fp_today.json', {}).rows || [], sent: Object.values(FA).flat() };
  if (!Object.keys(alerted(D, now)).length) return;
  const checks = read('bet_checks.json', {}).checks || {}, get = (u) => fetch(u, { headers: { 'user-agent': 'Mozilla/5.0', accept: 'application/json' }, signal: AbortSignal.timeout(20000) });
  const st = read('remind.json', { schema: 'remind_v1', note: 'Second alerts for bets not ticked after about 4 minutes (auto/remind.mjs).', seen: {} });
  const io = { left: balance, injuries: async () => { try { const r = await get('https://site.api.espn.com/apis/site/v2/sports/basketball/nba/injuries'); return r.ok ? await r.json() : null; } catch (e) { return null; } },
    odds: env.ODDS_API_KEY ? async (u) => { try { const r = await get(u), n = r.headers.get('x-requests-last'); return { ok: r.ok, j: r.ok ? await r.json() : null, last: n == null || n === '' ? 1 : Number(n) }; } catch (e) { return { ok: false, last: 1 }; } } : null };
  const R = await look({ checks, D, st, now, notify, io }); if (!R.changed) return;
  if (!await save('remind.json', () => st)) { console.log('::warning::remind.json not saved, so no reminder (it could repeat)'); return; }   // saved first: never the same reminder twice
  if (!R.go.length) return; let open = [];
  const ok = await save('bet_checks.json', (d) => { const c = d?.checks; open = c ? R.go.filter((k) => !c[k]?.placed_at && !c[k]?.missing_at) : []; return null; });   // his newest ticks, read only
  if (!ok || !open.length) { console.log('reminder: ticked meanwhile or ticks unreadable, nothing sent'); return; }
  const s = await pushSend({ title: notify.title || 'Message', body: text(open.length, Date.now()), url: (notify.app_url || 'https://random228967.github.io/Cbb-/') + '#morning' }); console.log('reminder:', open.length, s); if (!/sent [1-9]/.test(s)) console.log('::error::REMINDER NOT DELIVERED');
}
