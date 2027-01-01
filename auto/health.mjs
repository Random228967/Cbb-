// WATCHDOG (user yes, Dec 23 2026): one alert when something breaks. Reads saved files only, places nothing, uses 0 Odds API credits. A problem is alerted once, then stays listed in the app (health.json) until it is fixed.
// "Stopped" checks must fail twice in a row (about 30 minutes apart), because GitHub often starts jobs late.
import fs from 'node:fs';
import { pushSend, pushIds } from './push_lib.mjs';
import { balance, BET_FLOOR, comma } from './credits.mjs';
const env = process.env, read = (f, d) => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch (e) { return d; } };
const etp = (t) => Object.fromEntries(new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(new Date(t)).map((x) => [x.type, x.value]));
const ymd = (t) => { const e = etp(t || 0); return e.year + e.month + e.day; };
export function find(D, now) {   // D = the saved files -> [{id, text, twice}]
  const e = etp(now), min = +e.hour * 60 + +e.minute, mon = +e.month, day = ymd(now), out = [], age = (t) => (now - new Date(t || 0)) / 60e3, add = (id, text, twice) => out.push({ id, text, twice: !!twice }), hrs = (t) => { const a = age(t); return a > 1e6 ? 'a long time' : a >= 120 ? Math.round(a / 60) + ' hours' : Math.round(a) + ' minutes'; }, college = mon >= 11 || mon <= 4;
  const last = [D.ev.last_run, D.pin.last_run, D.pass.last_run, D.hb.last_run].filter(Boolean).sort().pop();
  if (min >= 480 && min < 1410 && age(last) > 60) add('scanner', `The Picks scanner has not run for ${hrs(last)}.`, true);
  if (min >= 840 && min < 1380 && age(D.fp.generated_at) > 420) add('props', `NBA props have not updated for ${hrs(D.fp.generated_at)}.`, true);
  if (college) {
    if (min >= 480 && min < 720 && !(D.nums.day === day && ymd(D.nums.made_at) === day)) add('numbers', "This morning's college totals numbers were not published, so there are no Totals bets today.");
    const mk = etp(D.nums.made_at || 0), early = +mk.hour * 60 + +mk.minute < 590;   // numbers made after ~9:50 AM leave no morning window to check (false alarm on Dec 23, the launch day)
    if (min >= 700 && min < 1380 && early && D.nums.day === day && (D.nums.games || []).some((g) => !g.t || new Date(g.t) - new Date(D.nums.made_at) > 3600e3) && !(D.morn.today?.day === day && (D.morn.today.looked ?? D.morn.today.checks > 0))) add('morning', `The morning Totals check did not finish today${D.morn.today?.day === day && D.morn.today.err ? ': ' + D.morn.today.err : ''}.`);
    if (min >= 570 && min < 1430 && age(D.night.updated_at) > 150) add('night', `The night-before Totals watcher has not saved for ${hrs(D.night.updated_at)}.`, true);
    if (D.early && min >= 570 && min < 1430 && age(D.early.updated_at) > 150) add('early', `The early Totals watcher has not saved for ${hrs(D.early.updated_at)}.`, true);
    if (min >= 690 && min < 1380 && age(D.argon.updated_at) > 180) add('argon', `ARGON has not run for ${hrs(D.argon.updated_at)}.`, true);
  }
  const P = [['Picks', D.ev.picks], ['Totals', D.morn.picks], ['Totals', D.night.picks], ['Totals', D.early?.picks], ['ARGON', D.argon.picks]];
  if (D.starter && age(D.starter.at) > 60) add('starter', `The job starter has not run for ${hrs(D.starter.at)}. GitHub's own timers take over, so some checks can be late.`, true);
  for (const [n, L] of P) { const bad = (L || []).filter((p) => p.alert_failed && !p.alerted_at && !['morning', 'night', 'early'].some((s) => D.resent?.[s + '|' + p.id]) && !p.old && age(p.logged_at) < 720 && new Date(p.commence_time) > now); if (bad.length) add('alert_' + n, `${bad.length} ${n} alert${bad.length > 1 ? 's' : ''} did not reach your phone: ${bad.map((p) => p.selection).join(', ')}.`); }
  if (D.fp.alert_error && age(D.fp.alert_error.at) < 360) add('alert_props', 'A prop alert did not reach your phone.');
  for (const [n, L] of P) { const st = (L || []).filter((p) => p.bet !== false && (p.bet || n === 'ARGON') && !p.old && p.status === 'OPEN' && age(p.commence_time) > 36 * 60); if (st.length) add('ungraded_' + n, `${st.length} ${n} bet${st.length > 1 ? 's are' : ' is'} still not graded after 36 hours.`); }
  if (Number.isFinite(D.ev.credits_left) && D.ev.credits_left < BET_FLOOR + 300) add('credits', `Odds API credits are down to ${D.ev.credits_left}. Live price checks stop at ${comma(BET_FLOOR)}.`);
  if (D.morn.record?.stop) add('stop_morning', 'Morning Totals bets stopped: after 30 bets they were not beating the closing line.'); if (D.night.record?.stop) add('stop_night', 'Night-before Totals bets stopped: after 30 bets they were not beating the closing line.');
  if (D.early?.record?.stop) add('stop_early', 'Early Totals bets stopped: after 30 bets they were not beating the closing line.');
  return out;
}
// SAFETY NET (user rule, Jan 1 2027: every real bet shows on Picks and sends an alert). Real bets that are open to bet now but have no delivered alert 10 minutes on -> [{ key, sel }].
// Covers Totals (sent once by their own job, no second try) and boosts reaching bet_from. Picks and Props re-send their own failed alerts; NFL wind and NHL goalies only become bets once the alert arrives.
export function unsent(D, now, sent = {}) {
  const e = etp(now), min = +e.hour * 60 + +e.minute, day = ymd(now), iso = `${e.year}-${e.month}-${e.day}`, CK = D.checks || {}, N = D.notify || {}, out = [], old = (t) => now - new Date(t) >= 10 * 60e3;
  const add = (key, sel) => { const c = CK[key] || {}; if (!sent[key] && !c.placed_at && !c.missing_at) out.push({ key, sel }); };
  for (const [src, led] of [['morning', D.morn], ['night', D.night], ['early', D.early]]) { if (N[src + '_alerts'] === 'paused') continue;
    for (const p of led?.picks || []) { const late = src === 'morning' ? now - new Date(p.logged_at) > 2.5 * 3600e3 : day > p.day || (day === p.day && min > 690);   // same time limits as the app's list
      if (p.bet && p.status === 'OPEN' && !p.alerted_at && old(p.logged_at) && !late && new Date(p.commence_time) - now > 10 * 60e3) add(src + '|' + p.id, p.selection); } }
  const B = D.bonus || {}; if (B.day && iso >= B.day && iso <= (B.until || B.day)) for (const t of B.tokens || []) {
    if (!(t.legs || []).length || /used|expired|skip|done|closed/i.test(t.status || '') || t.alerted_at || (t.bet_from && !old(t.bet_from))) continue;
    const m = /before (\d{1,2})(?::(\d\d))? ?([AP])M/i.exec(`${t.title || ''} ${t.rule || ''}`) || /(?:today|tonight)\D{0,12}?(\d{1,2})(?::(\d\d))? ?([AP])M/i.exec(t.game || '');
    if (m && (iso > B.day ? /today|tonight/i.test(t.game || '') : (+m[1] % 12 + (/p/i.test(m[3]) ? 12 : 0)) * 60 + +(m[2] || 0) <= min)) continue;   // its time has passed
    add(`bonus|${B.day}|${t.id}`, t.title); }
  return out;
}
export function update(H, found, now) {   // -> problems to alert now
  const iso = new Date(now).toISOString(), old = Object.fromEntries((H.problems || []).map((p) => [p.id, p])), seen = {}; H.waiting = H.waiting || {};
  H.problems = found.filter((f) => { if (!f.twice || old[f.id]) return true; seen[f.id] = 1; return !!H.waiting[f.id]; }).map((f) => ({ id: f.id, text: f.text, since: old[f.id]?.since || iso, ...(old[f.id]?.alerted_at ? { alerted_at: old[f.id].alerted_at } : {}) }));
  H.waiting = Object.fromEntries(Object.keys(seen).filter((k) => !H.problems.some((p) => p.id === k)).map((k) => [k, 1]));
  return H.problems.filter((p) => !p.alerted_at);
}
async function main() {
  const now = Date.now(), H = read('health.json', { problems: [], waiting: {} }), N = read('auto/notify.json', {}), before = JSON.stringify([H.problems.map((p) => [p.id, p.alerted_at]), H.waiting]); let hb = {}; try { hb = await (await fetch(`https://api.github.com/repos/${env.GITHUB_REPOSITORY}/contents/status/ev_scan.json?ref=odds-data`, { headers: { Authorization: `Bearer ${env.GITHUB_TOKEN}`, Accept: 'application/vnd.github.raw+json' }, signal: AbortSignal.timeout(15000) })).json(); } catch (e) { console.log('no heartbeat file', e.message); }
  let starter = null; try { const r = await fetch(`https://api.github.com/repos/${env.GITHUB_REPOSITORY}/contents/status/starter.json?ref=odds-data`, { headers: { Authorization: `Bearer ${env.GITHUB_TOKEN}`, Accept: 'application/vnd.github.raw+json' }, signal: AbortSignal.timeout(15000) }); if (r.ok) starter = await r.json(); } catch (e) { console.log('no starter heartbeat', e.message); }
  const D = { starter, ev: read('ev_ledger.json', {}), pin: read('ev_pin_ledger.json', {}), pass: read('ev_pass_ledger.json', {}), hb, fp: read('fp_today.json', {}), nums: read('morning_numbers.json', {}), morn: read('morning_ledger.json', {}), night: read('night_ledger.json', {}), early: read('early_ledger.json', {}), argon: read('argon_ledger.json', {}), bonus: read('bonus_today.json', {}), checks: read('bet_checks.json', {}).checks, notify: N };
  const bal = await balance(); if (bal != null) { D.ev.credits_left = bal; console.log('credits left', bal); }   // Dec 26 fix: the scanner's saved number can be a day old
  let fail = false; const was = JSON.stringify(H.bet_alerts || {}); H.bet_alerts = Object.fromEntries(Object.entries(H.bet_alerts || {}).filter(([, t]) => now - new Date(t) < 9 * 864e5));
  const miss = N.alerts === 'paused' ? [] : unsent(D, now, H.bet_alerts);
  if (miss.length) { const r = await pushSend({ title: N.title || 'Message', body: `Got ${miss.length === 1 ? 'one' : miss.length} ready now. Tap to see ${miss.length === 1 ? 'it' : 'them'}.`, url: (N.app_url || 'https://random228967.github.io/Cbb-/') + '#morning' }); console.log('bet alert', miss.length, r); if (/sent [1-9]/.test(r)) for (const x of miss) H.bet_alerts[x.key] = new Date(now).toISOString(); else fail = true; }   // not delivered: tried again next run
  D.resent = H.bet_alerts;
  const go = update(H, find(D, now), now), m = +etp(now).hour * 60 + +etp(now).minute;
  if (go.length && m >= 480 && m < 1410) { const r = N.alerts === 'paused' || N.health_alerts === 'paused' ? 'alerts paused' : await pushSend({ title: N.title || 'Message', body: `${go.length === 1 ? 'One app check needs' : go.length + ' app checks need'} a look. Tap to see.`, url: N.app_url || 'https://random228967.github.io/Cbb-/' }); console.log(r); if (/sent [1-9]/.test(r)) for (const p of go) p.alerted_at = new Date(now).toISOString(); else if (r !== 'alerts paused') fail = true; }
  const ids = pushIds(), idsNew = !!ids && JSON.stringify(ids) !== JSON.stringify(H.push_ids || null); if (ids) H.push_ids = ids;
  const changed = JSON.stringify([H.problems.map((p) => [p.id, p.alerted_at]), H.waiting]) !== before || idsNew || JSON.stringify(H.bet_alerts) !== was; H.updated_at = new Date(now).toISOString(); if (changed || !fs.existsSync('health.json') || ymd(read('health.json', {}).updated_at) !== ymd(now)) fs.writeFileSync('health.json', JSON.stringify(H, null, 1));
  console.log('problems', H.problems.map((p) => p.text), 'seen once', Object.keys(H.waiting)); if (fail) { console.log('::error::WATCHDOG ALERT NOT DELIVERED'); process.exitCode = 1; }   // a failed run makes GitHub email the owner: the fallback when phone alerts are down
}
if (!env.TEST && /health\.mjs$/.test(process.argv[1] || '')) await main();
