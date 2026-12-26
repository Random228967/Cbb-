// PAPER TEST ONLY (Dec 21 2026, user-approved): injury-speed NBA props. Never bets, never alerts.
// When a rotation player (24+ projected minutes) is newly ruled OUT, read the three books' and four other books' props for his teammates at once
// and again ~15 minutes later. Question: are DraftKings / FanDuel / Fanatics still on an old line, and is it worth betting?
// PRE-REGISTERED (before any data). Rule R3 (primary): teammate OVER at one of our books when another book's line is 1+ higher at the first look.
//   Rule R2 (secondary): our price is 2%+ better than the no-vig median of 3+ other books at the same line. Measure: ev15 = our first-look price
//   against the market's fair price ~15 min later (same line). DEAD if after 20 events the mean R3 ev15 is <= +1%. Proposed as a live test only if
//   the by-event 90% interval is above 0 at 20+ events. MODE=scan one pass (the workflow loops every 60 s) | MODE=grade ESPN box scores.
import { ODDS_API_KEY, oddsOff } from './odds_switch.mjs';
import { balance } from './credits.mjs';
import fs from 'node:fs'; import { execFileSync } from 'node:child_process';
const env = process.env, MODE = env.MODE || 'scan', OAK = ODDS_API_KEY, FPK = env.FANTASYPROS_API_KEY, FILE = 'inj_ledger.json', ST = env.ST || '/tmp/inj_state.json';
if (oddsOff && MODE !== 'grade') { console.log('Odds API switched off (auto/notify.json odds_api): nothing fetched'); process.exit(0); }
const DAY_CAP = Number(env.INJ_DAY_CAP ?? (Date.now() < Date.parse('2027-01-01T05:00:00Z') ? 0 : 9))   /* Dec 26: 0 until the Jan 1 reset, so the last credits go to real bets; back to 9 by itself */   /* Dec 22: 18 -> 9, credit budget */, FLOOR = 3000, MIN_MIN = 24, MATE_MIN = 18, MINE = ['draftkings', 'fanduel', 'fanatics'], BOOKS = [...MINE, 'betmgm', 'williamhill_us', 'betrivers', 'espnbet'];
const MK = { player_points: 'PTS', player_rebounds: 'REB', player_assists: 'AST' };
const TEAM = { ATL: 'Hawks', BOS: 'Celtics', BKN: 'Nets', BRK: 'Nets', CHA: 'Hornets', CHO: 'Hornets', CHI: 'Bulls', CLE: 'Cavaliers', DAL: 'Mavericks', DEN: 'Nuggets', DET: 'Pistons', GSW: 'Warriors', GS: 'Warriors', HOU: 'Rockets', IND: 'Pacers', LAC: 'Clippers', LAL: 'Lakers', MEM: 'Grizzlies', MIA: 'Heat', MIL: 'Bucks', MIN: 'Timberwolves', NOP: 'Pelicans', NOR: 'Pelicans', NO: 'Pelicans', NYK: 'Knicks', NY: 'Knicks', OKC: 'Thunder', ORL: 'Magic', PHI: '76ers', PHX: 'Suns', PHO: 'Suns', POR: 'Blazers', SAC: 'Kings', SAS: 'Spurs', SA: 'Spurs', TOR: 'Raptors', UTA: 'Jazz', UTH: 'Jazz', WAS: 'Wizards' };
const read = (f, d) => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch (e) { return d; } };
const dec = (o) => (o > 0 ? 1 + o / 100 : 1 + 100 / -o), imp = (o) => (o < 0 ? -o / (-o + 100) : 100 / (o + 100));
const median = (a) => { const s = [...a].sort((x, y) => x - y), n = s.length; return n % 2 ? s[(n - 1) / 2] : (s[n / 2 - 1] + s[n / 2]) / 2; };
const cn = (x) => String(x || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z ]/g, '').replace(/\b(jr|sr|ii|iii|iv)\b/g, '').replace(/\s+/g, ' ').trim();
const etDay = (t = new Date()) => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York' }).format(t);
const J = async (u, h) => { try { const r = await fetch(u, { headers: h || {}, signal: AbortSignal.timeout(20000) }); return r.ok ? { j: await r.json(), r } : { j: null, r }; } catch (e) { return { j: null, r: null }; } };
const led = read(FILE, { schema: 'inj_test_v1', note: 'PAPER TEST: teammate props right after a rotation player is ruled out. Never bets, never alerts.', events: [], picks: [], credits: {} });
const save = () => fs.writeFileSync(FILE, JSON.stringify(led));
// ---- sources ----
async function espnOut() {
  const { j } = await J('https://site.api.espn.com/apis/site/v2/sports/basketball/nba/injuries'); if (!j) return null;
  const m = new Map(); for (const t of j.injuries || []) for (const e of t.injuries || []) if (/^out$/i.test(e.status || '') || /ruled out|will not play|won't play/i.test(e.shortComment || '')) if (e.athlete?.displayName) m.set(cn(e.athlete.displayName), { name: e.athlete.displayName, src: 'espn', at: e.date || null });
  return m;
}
export const parseReport = (txt) => { const o = []; for (const m of txt.matchAll(/([A-Z][A-Za-zÀ-ž'’.\-]*(?: (?!Out|Questionable)[A-Z][A-Za-zÀ-ž'’.\-]*)*(?: (?:Jr\.|Sr\.|II|III|IV))?),\s?([A-Z][A-Za-zÀ-ž'’.\-]*(?: [A-Z][A-Za-zÀ-ž'’.\-]*)*)\s+(Out|Questionable|Doubtful|Probable|Available)\b/g)) o.push([`${m[2]} ${m[1]}`.replace(/\s+/g, ' '), m[3]]); return o; };
async function nbaOut(st) {   // official report: a PDF snapshot every 15 minutes
  const m = new Map(); st.pdf ||= {};
  for (const back of [0, 15]) {
    const t = new Date(Math.floor((Date.now() - back * 60e3) / 900e3) * 900e3), p = Object.fromEntries(new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', hour: '2-digit', minute: '2-digit', hour12: true }).formatToParts(t).map((x) => [x.type, x.value]));
    const slot = `${etDay(t)}_${p.hour}_${p.minute}${p.dayPeriod.toUpperCase()}`; if (st.pdf[slot]) continue;
    try {
      const r = await fetch(`https://ak-static.cms.nba.com/referee/injury/Injury-Report_${slot}.pdf`, { signal: AbortSignal.timeout(20000) }); if (!r.ok) continue;
      fs.writeFileSync('/tmp/inj.pdf', Buffer.from(await r.arrayBuffer())); const rows = parseReport(execFileSync('pdftotext', ['-layout', '/tmp/inj.pdf', '-'], { encoding: 'utf8' }));
      st.pdf[slot] = rows.length; console.log(`official report ${slot}: ${rows.length} players`);
      for (const [n, s] of rows) if (s === 'Out') m.set(cn(n), { name: n, src: 'nba', at: t.toISOString() });
    } catch (e) { console.log('official report', slot, String(e.message).slice(0, 80)); st.pdf[slot] = -1; }
  }
  return m;
}
// ---- props ----
async function props(id) {
  const day = etDay(); led.credits[day] ||= 0; if (led.credits[day] + 3 > DAY_CAP) { console.log('inj: day cap'); return null; }
  const { j, r } = await J(`https://api.the-odds-api.com/v4/sports/basketball_nba/events/${id}/odds?apiKey=${OAK}&bookmakers=${BOOKS.join(',')}&markets=${Object.keys(MK).join(',')}&oddsFormat=american`);
  led.credits[day] += Number(r?.headers.get('x-requests-last') || 0); const left = Number(r?.headers.get('x-requests-remaining') || NaN); if (Number.isFinite(left)) led.credits_left = left;
  if (!j) return null; const by = {};
  for (const b of j.bookmakers || []) for (const k of b.markets || []) for (const o of k.outcomes || []) if (o.point != null) (((by[`${cn(o.description)}|${k.key}|${o.point}|${b.key}`] ||= {}))[o.name] = o.price);
  return Object.entries(by).filter(([, x]) => x.Over && x.Under).map(([k, x]) => { const [p, m, l, b] = k.split('|'); return [p, m, Number(l), b, x.Over, x.Under]; });
}
const nv = (r) => imp(r[4]) / (imp(r[4]) + imp(r[5]));
export function choose(ev, rows) {   // first look only: nothing from the later snapshot is used to pick
  const out = [];
  for (const [p, m, l, b, o, u] of rows) {
    if (!MINE.includes(b) || !ev.mates.includes(p)) continue;
    const oth = rows.filter((x) => x[0] === p && x[1] === m && x[3] !== b), same = oth.filter((x) => x[2] === l), up = Math.max(...oth.map((x) => x[2]), -1);
    const add = (rule, side, price, note) => out.push({ pick_id: `inj_${ev.key}_${p.replace(/ /g, '-')}_${m}_${l}_${b}_${side}_${rule}`, event_key: ev.key, rule, player: p, mk: m, line: l, side, book: b, price, note, logged_at: ev.t0, commence_time: ev.tip, status: 'OPEN', pnl: 0 });
    if (up >= l + 1 && o >= -200) add('R3', 'Over', o, `another book is at ${up}`);
    if (same.length >= 3) { const f = median(same.map(nv)); for (const [s, pr, q] of [['Over', o, f], ['Under', u, 1 - f]]) if (q * dec(pr) - 1 >= 0.02 && pr >= -200) add('R2', s, pr, `median of ${same.length} books`); }
  }
  return out;
}
async function scan() {
  const st = read(ST, null) || { seen: null, mins: {}, fpAt: 0 };
  if (Date.now() - st.fpAt > 45 * 60e3) {   // projected minutes: the highest seen today (they drop to 0 once he is out)
    const y = new Date().getFullYear() - (new Date().getMonth() >= 8 ? 0 : 1), { j } = await J(`https://api.fantasypros.com/public/v2/json/nba/${y}/projections?type=daily`, { 'x-api-key': FPK });
    if (j?.player) { if (st.day !== etDay()) { st.day = etDay(); st.mins = {}; } for (const p of j.player) { const k = cn(p.name), m = Number(p.minutes) || 0; if (!st.mins[k] || m > st.mins[k].m) st.mins[k] = { m, t: p.team_id }; } st.fpAt = Date.now(); }
  }
  const E = await espnOut(), N = await nbaOut(st), all = new Map([...N, ...(E || [])]);
  const firstRun = !st.seen; st.seen ||= {}; const fresh = [];
  if (!E && firstRun) { console.log('ESPN unavailable at start; waiting'); return; }
  for (const [k, x] of all) { if (!st.seen[k]) { st.seen[k] = etDay(); if (!firstRun) fresh.push([k, x]); } }
  if (E) for (const k of Object.keys(st.seen)) if (!all.has(k) && !E.has(k) && st.seen[k] !== etDay()) delete st.seen[k];   // back from injury on an earlier day: can be 'newly out' again
  if (firstRun) console.log(`start: ${all.size} players already out, ${Object.keys(st.mins).length} projections`);
  const want = fresh.filter(([k]) => (st.mins[k]?.m || 0) >= MIN_MIN);
  for (const [k, x] of fresh) console.log(`newly out: ${x.name} (${x.src}) proj ${st.mins[k]?.m ?? '?'} min`);
  if (want.length) {
    const { j: evs } = await J(`https://api.the-odds-api.com/v4/sports/basketball_nba/events?apiKey=${OAK}`);   // free
    const bal = await balance(); if (bal != null) led.credits_left = bal;
    for (const [k, x] of want) {
      const nick = TEAM[st.mins[k].t], g = (evs || []).find((e) => nick && (e.home_team.endsWith(nick) || e.away_team.endsWith(nick)) && new Date(e.commence_time) - Date.now() > 10 * 60e3 && new Date(e.commence_time) - Date.now() < 12 * 3600e3); if (!g) continue;
      if (led.events.some((v) => v.game_id === g.id && Date.now() - new Date(v.t0) < 30 * 60e3) || (led.credits_left != null && led.credits_left < FLOOR)) continue;
      const rows = await props(g.id); if (!rows) continue;
      const ev = { key: `${g.id.slice(0, 8)}_${k.replace(/ /g, '-')}`, game_id: g.id, game: `${g.away_team} @ ${g.home_team}`, out: x.name, out_min: st.mins[k].m, src: x.src, src_at: x.at, t0: new Date().toISOString(), tip: g.commence_time, mates: Object.keys(st.mins).filter((q) => q !== k && st.mins[q].t === st.mins[k].t && st.mins[q].m >= MATE_MIN) };
      ev.rows0 = rows.filter((q) => ev.mates.includes(q[0])); const P = choose(ev, ev.rows0); led.events.push(ev); led.picks.push(...P); console.log(`inj event: ${x.name} out, ${ev.game}: ${ev.rows0.length} teammate prices, ${P.length} paper picks`); save();
    }
  }
  for (const ev of led.events.filter((v) => !v.t15 && !v.missed)) {
    const age = Date.now() - new Date(ev.t0); if (age < 15 * 60e3) continue;
    if (age > 45 * 60e3 || new Date(ev.tip) <= Date.now()) { ev.missed = true; save(); continue; }
    const rows = await props(ev.game_id); if (!rows) { if (age > 25 * 60e3) ev.missed = true; save(); continue; }
    ev.t15 = new Date().toISOString(); ev.rows15 = rows.filter((q) => ev.mates.includes(q[0]));
    for (const p of led.picks.filter((q) => q.event_key === ev.key)) {
      const same = ev.rows15.filter((q) => q[0] === p.player && q[1] === p.mk && q[2] === p.line), any = ev.rows15.filter((q) => q[0] === p.player && q[1] === p.mk);
      p.line15 = any.length ? median(any.map((q) => q[2])) : null; p.still_there = same.some((q) => q[3] === p.book);
      if (same.length >= 2) { const f = median(same.map(nv)); p.ev15 = Number(((p.side === 'Over' ? f : 1 - f) * dec(p.price) - 1).toFixed(4)); }
    }
    save(); console.log(`inj follow-up: ${ev.out}`);
  }
  fs.writeFileSync(ST, JSON.stringify(st));
}
async function grade() {
  const open = led.picks.filter((p) => p.status === 'OPEN' && Date.now() - new Date(p.commence_time) > 4 * 3600e3), days = new Set(open.map((p) => etDay(new Date(p.commence_time)).replace(/-/g, ''))), box = {};
  for (const d of days) { const { j } = await J(`https://site.api.espn.com/apis/site/v2/sports/basketball/nba/scoreboard?dates=${d}`);
    for (const e of j?.events || []) { if (!e.competitions?.[0]?.status?.type?.completed) continue; const { j: s } = await J(`https://site.api.espn.com/apis/site/v2/sports/basketball/nba/summary?event=${e.id}`);
      for (const t of s?.boxscore?.players || []) for (const g of t.statistics || []) for (const a of g.athletes || []) if (a.stats?.length) box[`${d}|${cn(a.athlete?.displayName)}`] = Object.fromEntries((g.labels || []).map((l, i) => [l, Number(a.stats[i])])); } }
  let n = 0; for (const p of open) { const v = box[`${etDay(new Date(p.commence_time)).replace(/-/g, '')}|${p.player}`]?.[MK[p.mk]];
    if (!Number.isFinite(v)) { if (Date.now() - new Date(p.commence_time) > 48 * 3600e3) p.status = 'VOID'; continue; }
    const m = p.side === 'Over' ? v - p.line : p.line - v; p.result_stat = v; p.status = m > 0 ? 'WIN' : m < 0 ? 'LOSS' : 'PUSH'; p.pnl = m > 0 ? Number((dec(p.price) - 1).toFixed(4)) : m < 0 ? -1 : 0; n++; }
  for (const e of led.events) if (Date.now() - new Date(e.tip) > 45 * 86400e3) { delete e.rows0; delete e.rows15; }
  save(); console.log(`inj grade: ${n} graded`);
}
if (!env.INJ_LIB) { if (MODE === 'grade') await grade(); else await scan(); }
