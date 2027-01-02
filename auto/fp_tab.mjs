// FantasyPros research tab (separate from the betting tabs; never alerts, never bets).
// MODE=scan : FantasyPros NBA daily projections + NBA/NFL news, today's NBA player props (Odds API), compares each projection with the
//             books' line, writes fp_today.json (what the tab shows) and logs the biggest gaps to fp_ledger.json as a TEST.
//             NFL (added Dec 13): FantasyPros only grades analysts on their weekly RANKINGS (the stat projections come from 5 separate
//             sources and can't be filtered by analyst). So: where the 10 most accurate analysts rank a player well above / below
//             where the rest of FantasyPros' default weekly panel ranks him (both groups: rankings updated in the last 6 days),
//             log his main yardage prop that way
//             (QB pass yds, RB rush yds, WR/TE rec yds) as a TEST.
// MODE=grade: grades fp_ledger.json from ESPN box scores.
import { ODDS_API_KEY, oddsOff } from './odds_switch.mjs';
import fs from 'node:fs';
import { propsFull, fpPaper } from './bet_rules.mjs';
import { PROP_FLOOR, nflPropCap, paidCloseCap, propsMoreOk, lastCallCap } from './credits.mjs';
import { pinProps, pinCheck } from './pin_props.mjs';   // Dec 21: Pinnacle's own props as a price check (information only)
import { split as injSplit, nickKey, tipSoon, SETTLE_MIN, lateClear } from './prop_injury.mjs';   // Dec 25 (user yes): narrower injury hold
import { tipScan } from './tip_scan.mjs';   // Dec 25 (user yes): full re-scan about an hour before tip
import { minutesTag } from './minutes_test.mjs';   // Jan 1 2027 (user yes): paper test, tags only
import { limitLog, worse as limWorse } from './limit_test.mjs';   // Dec 26 (user): 3% and 4% price limits, paper only
import { observe as gapObserve, grade as gapGrade, openDays as gapDays } from './gap_test.mjs';   // Dec 22: off-market price paper test (no extra credits, never alerts)
const GAPJ = [];
import { pushSend } from './push_lib.mjs';   // Dec 20: app web-push alongside ntfy
const env = process.env, EARLY = env.EARLY === '1' || env.EARLY === 'tomorrow', MODE = env.MODE || 'scan', FPK = env.FANTASYPROS_API_KEY, OAK = ODDS_API_KEY;
const FP = 'https://api.fantasypros.com/public/v2/json', FH = { 'x-api-key': FPK, accept: 'application/json' };
const BOOKS = 'draftkings,fanduel,fanatics,betmgm,williamhill_us,betrivers,espnbet';
const MINE = ['draftkings', 'fanduel', 'fanatics'];
const BNAME = { draftkings: 'DraftKings', fanduel: 'FanDuel', fanatics: 'Fanatics', betmgm: 'BetMGM', williamhill_us: 'Caesars', betrivers: 'BetRivers', espnbet: 'ESPN Bet' };
// market -> [FantasyPros field, ESPN box label, variance factor (stat variance ~ k x mean)]
const MK = { player_points: ['points', 'PTS', 2.2], player_rebounds: ['rebounds', 'REB', 1.3], player_assists: ['assists', 'AST', 1.4], player_threes: ['three_points_made', '3PT', 1.3] };
const LOG_EDGE = 0.10, LOG_GAP = 0.20, LOG_MIN = 20, LOG_PER_DAY = 15, DAY_CAP = lastCallCap(Number(env.FP_DAY_CAP || 64), 160), BASE_CAP = 35, FLOOR = PROP_FLOOR;   // Dec 23 (user: "increase the limit to not miss games"): 35 -> 64 = 16 games, a full night. See moreOk
// Games past the old 35-credit cap are bought only while the balance leaves 40 credits a day for the live bet checks until the reset on the 1st.
const daysToReset = () => { const d = new Date(), n = Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 1); return Math.max(1, Math.ceil((n - d) / 864e5)); }, moreOk = (used, left) => propsMoreOk({ used, left, base: BASE_CAP, floor: FLOOR, days: daysToReset() });   // Dec 28: no double reserve until Jan 1
// NFL: position -> prop market; market -> [ESPN box group, ESPN label]
const NFL_POS = { QB: 'player_pass_yds', RB: 'player_rush_yds', WR: 'player_reception_yds', TE: 'player_reception_yds' };
const NFL_MKT = { player_pass_yds: ['passing', 'YDS', 'Pass yds'], player_rush_yds: ['rushing', 'YDS', 'Rush yds'], player_reception_yds: ['receiving', 'YDS', 'Rec yds'] };
const NFL_DEPTH = { QB: 24, RB: 36, WR: 48, TE: 18 };   // only players the analysts rank inside this (starters / real roles)
const FP_PAPER = (() => { try { return fpPaper(JSON.parse(fs.readFileSync('auto/notify.json', 'utf8'))); } catch (e) { return true; } })();   // Dec 31 (user): FantasyPros picks are paper until the analysis is done. bet_state 'now' then means "passes every rule"; the app shows it as a paper pick
const PROPS_HALF = (() => { try { return !propsFull(JSON.parse(fs.readFileSync('auto/notify.json', 'utf8'))); } catch (e) { return true; } })();
const PRICE_GATE = -0.03;   // Dec 28 evening (user: "Put it back to 3%"; was 0% since that morning, 3% since Dec 26, 2% since Dec 21): BET NOW only if our price is no worse than 3% below the US books' no-vig market price. Pinnacle's price is shown, never blocks
const NFL_TOP = 10, NFL_MOVE = 3, NFL_REL = 0.15, NFL_PER_DAY = 20, NFL_DAY_CAP = nflPropCap(Number(env.FP_NFL_DAY_CAP || 6));   // Dec 21: 15 -> 6 (credit budget; 2 graded NFL props so far)
const SETTLE = env.FP_SETTLE === '1';   // Dec 25: half-hourly run that only re-checks held props of games about to tip
const TOMORROW = env.EARLY === 'tomorrow';   // Dec 24 (user request): evening preview of all of tomorrow's games, with tomorrow's projections. Preview rows never alert, count or become bets
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const dec = (o) => (o > 0 ? 1 + o / 100 : 1 + 100 / -o), imp = (o) => (o < 0 ? -o / (-o + 100) : 100 / (o + 100));
const median = (a) => { const s = [...a].sort((x, y) => x - y), n = s.length; return n % 2 ? s[(n - 1) / 2] : (s[n / 2 - 1] + s[n / 2]) / 2; };
const Phi = (z) => { const t = 1 / (1 + 0.2316419 * Math.abs(z)), d = 0.3989423 * Math.exp(-z * z / 2); const p = d * t * (0.3193815 + t * (-0.3565638 + t * (1.781478 + t * (-1.821256 + t * 1.330274)))); return z > 0 ? 1 - p : p; };
const pn = (x) => String(x || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z ]/g, '').replace(/\b(jr|sr|ii|iii|iv)\b/g, '').replace(/\s+/g, ' ').trim();
const etDay = (t = new Date()) => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York' }).format(t);
const read = (f, d) => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch (e) { return d; } };
const led = read('fp_ledger.json', { schema: 'fp_test_v1', note: 'TEST ONLY: FantasyPros projection vs the books\' prop line. Never bets.', picks: [], credits: {} });
// Dec 18 fix: network/JSON errors no longer abort the run (credits already spent would go unrecorded). Returns { ok, status, j, rem }.
const safeFetch = async (u) => { try { const r = await fetch(u); const rem = r.headers.get('x-requests-remaining'); let j = null; try { j = await r.json(); } catch (e) { /* not JSON */ } return { ok: r.ok, status: r.status, j, rem: rem == null ? null : Number(rem), last: Number(r.headers.get('x-requests-last') || 0) }; } catch (e) { console.log('fetch failed', u.split('?')[0], String(e).slice(0, 80)); return { ok: false, status: 0, j: null, rem: null, last: 0 }; } };
const getJson = async (u) => { const r = await safeFetch(u); return r.ok ? r.j : null; };
// Dec 18 fix: odds-feed vs ESPN name variants (both sides map to one key) + accent/Jr. stripping via pn
const ALIAS = { 'nic claxton': 'nicolas claxton', 'herb jones': 'herbert jones', 'bub carrington': 'carlton carrington' };
const cn = (x) => { const n = pn(x); return ALIAS[n] || n; };
const fpGet = async (path) => { for (let a = 0; a < 3; a++) { try { const r = await fetch(FP + path, { headers: FH }); if (r.status === 429 || r.status >= 500) { await sleep(4000); continue; } return r.ok ? await r.json() : null; } catch (e) { await sleep(3000); } } return null; };   // Dec 18 fix: retry network errors / 5xx
const probOver = (mu, line, k) => {   // stat > line (half-point) / >= line+1 (whole number; push at line)
  const sd = Math.sqrt(k * Math.max(mu, 0.3) + (0.15 * mu) ** 2);
  return Number.isInteger(line) ? { over: 1 - Phi((line + 0.5 - mu) / sd), under: Phi((line - 0.5 - mu) / sd) } : { over: 1 - Phi((line - mu) / sd), under: Phi((line - mu) / sd) };
};

// <inj-classifier> Dec 18: ESPN injury report -> per-entry class. 'out' | 'question' | 'in' (settled as playing).
const INJ_OUT = /ruled out|will not play|won't play|has been downgraded to out|\bnot (be )?available\b|\bunavailable\b/i;
const INJ_IN = /(?<!not )\bavailable\b|\bprobable\b|will play|cleared to play|will return/i;
const injClass = (e) => { const c = String(e.shortComment || e.longComment || ''); if (/^out$/i.test(String(e.status || ''))) return 'out'; if (INJ_OUT.test(c)) return 'out'; if (INJ_IN.test(c)) return 'in'; return 'question'; };
// </inj-classifier>
const tnick = (x) => String(x || '').toLowerCase().replace(/[^a-z0-9 ]/g, ' ').trim().split(/\s+/).pop();   // Dec 18: NBA nicknames are unique ('LA Clippers' = 'Los Angeles Clippers')
// Dec 18: closing-line tracking. For every OPEN NBA fp_ledger pick on this event whose market was fetched, record the latest line/price at the
// pick's book (close_*). Called after every props fetch (scan, re-price, MODE=close); the last call before tip is the close.
const recordCloses = (g, j) => {
  let n = 0;
  for (const p of [...led.picks, ...(led.limit_test || [])]) {
    if (p.event_id !== g.id || p.status !== 'OPEN' || (p.sport && p.sport !== 'NBA') || !MK[p.mk]) continue;
    const by = {};   // line -> book -> {Over, Under} for this player
    for (const B of j.bookmakers || []) {
      const m = (B.markets || []).find((x) => x.key === p.mk); if (!m) continue;
      for (const o of m.outcomes || []) if (o.point != null && cn(o.description) === cn(p.player)) (((by[o.point] ||= {})[B.key]) ||= {})[o.name] = o.price;
    }
    if (!Object.keys(by).length) continue;   // market not fetched or player pulled: keep the previous close
    const bk = (p.mine && p.mine.book) || (p.best && p.best.book);
    let L = by[p.line] && by[p.line][bk] && by[p.line][bk][p.side] != null ? p.line : null;
    if (L == null) { const offered = Object.keys(by).filter((l) => by[l][bk] && by[l][bk][p.side] != null).map(Number).sort((a, b) => Math.abs(a - p.line) - Math.abs(b - p.line)); L = offered.length ? offered[0] : null; }
    if (L == null) L = Number(Object.entries(by).sort((a, b) => Object.keys(b[1]).length - Object.keys(a[1]).length)[0][0]);   // book gone: consensus line, no price
    const books = by[L] || {}, full = Object.values(books).filter((x) => x.Over && x.Under);
    const mkt = full.length ? median(full.map((x) => imp(x.Over) / (imp(x.Over) + imp(x.Under)))) : null;
    p.close_line = Number(L); p.close_book = bk || null; p.close_price = books[bk] && books[bk][p.side] != null ? books[bk][p.side] : null;
    p.close_p_market = mkt == null ? null : Number((p.side === 'Over' ? mkt : 1 - mkt).toFixed(3)); p.close_line_moved = Number(L) !== Number(p.line); p.close_at = new Date().toISOString(); n++;
  }
  return n;
};

if (MODE === 'scan') {
  const day = etDay(); led.credits[day] = led.credits[day] || 0;
  const RUN_START = new Date().toISOString();   // Dec 18: rows priced at/after this were re-checked this run
  const etMinNow = (() => { const d = new Date(new Date().toLocaleString('en-US', { timeZone: 'America/New_York' })); return d.getHours() * 60 + d.getMinutes(); })();
  const LATE = etMinNow >= 17 * 60;   // Dec 18: the late-afternoon update (5:40 PM ET scan) settles 'wait' rows
  const espnInj = await getJson('https://site.api.espn.com/apis/site/v2/sports/basketball/nba/injuries');   // Dec 18: free, once per scan
  const proj = await fpGet(`/nba/${new Date().getFullYear() - (new Date().getMonth() >= 8 ? 0 : 1)}/projections?type=daily${TOMORROW ? '&date=' + etDay(new Date(Date.now() + 864e5)) : ''}`); await sleep(1500); if (TOMORROW) console.log('fp: projections dated', proj && proj.date, 'players', proj && proj.player && proj.player.length, 'updated', proj && proj.last_updated_ts);
  if (TOMORROW && String(proj && proj.date).slice(0, 10) !== etDay(new Date(Date.now() + 864e5))) { console.log("fp: tomorrow's projections are not posted; nothing scanned"); process.exit(0); }
  const nbaNews = await fpGet('/nba/news?limit=40'); await sleep(1500);
  const nflNews = await fpGet('/nfl/news?limit=30');
  const P = new Map();
  for (const p of (proj && proj.player) || []) P.set(pn(p.name), p);
  // Dec 22 (user-approved): backup-minutes bump, LIVE (half stake until Dec 31, then the normal prop stake). auto/nba_bump.py lists role players whose 28+ min teammate is newly out.
  // Fitted Jan-Apr 2026; offline check was weak. A list older than 30 min is ignored.
  const BUMP = { minutes: 1.06, points: 0.75, rebounds: 0.18, assists: 0.23, three_points_made: 0.01 };
  const bumpToday = read('nba_bump.json', {}).today || {}, AVG = Date.now() - Date.parse(bumpToday.at || 0) < 6 * 3600e3 ? bumpToday.avg || null : null;
  if (Date.now() - Date.parse(bumpToday.at || 0) < 30 * 60e3) {
    let n = 0;
    for (const [name, out] of Object.entries(bumpToday.players || {})) {
      const p = P.get(name); if (!p || !(Number(p.minutes) > 0)) continue;
      const q = { ...p, bumped: out, fp_raw: p };
      for (const [f, b] of Object.entries(BUMP)) if (Number.isFinite(Number(p[f]))) q[f] = Number(p[f]) + b;
      P.set(name, q); n++;
    }
    console.log(`fp: backup bump applied to ${n} projections`);
  } else console.log('fp: no fresh backup-bump list; using FantasyPros as is');
  const bumpTags = (r, fp) => { if (fp && fp.bumped) { r.bumped = fp.bumped; r.proj_fp = Number(Number(fp.fp_raw[MK[r.mk][0]]).toFixed(1)); r.minutes_fp = Number(Number(fp.fp_raw.minutes).toFixed(1)); } else { delete r.bumped; delete r.proj_fp; delete r.minutes_fp; } };
  // NBA props, games in the next 10 hours
  const rows = []; let left = null; const fetchedNow = new Set(), refreshedNow = new Set();
  const BB_EDGE = Number(env.FP_BB_EDGE || 0.35);   // Dec 16: Bet-button cut raised to 40% edge at your own book (history: 8-2, +4.6u at 40%+ vs 12-6, +3.7u at 10%+)
const MIN_LINE = 3.5;   // Dec 26 (user yes): bets only on lines ABOVE 3.5 (graded: 82-67 above, 53-66 at 3.5 or less). Shorter lines are still logged and graded as tests, never bet
const isBBrow = (r) => r.line > MIN_LINE && r.mine && r.mine.edge >= BB_EDGE && r.gap >= LOG_GAP && r.minutes >= LOG_MIN && r.n_books >= 4;
  const prior = read('fp_today.json', {}).rows || [], refreshedKeep = new Map();
  for (const r of prior) if (!r.early && isBBrow(r)) { const e = refreshedKeep.get(r.event_id) || { mks: new Set(), old: [] }; e.mks.add(r.mk); refreshedKeep.set(r.event_id, e); }
  // Dec 18 fix: if FantasyPros projections did not load, every game would be paid for, marked done and produce no rows (blank tab all day).
  const PROJ_OK = P.size >= 50, NFL_ONLY = env.FP_NFL_ONLY === '1';   // Dec 18 fix: weekend 9:35 AM run scans NFL only
  if (OAK && !PROJ_OK) console.log(`fp: only ${P.size} projections loaded; skipping NBA props this run (no credits spent)`);
  if (OAK && PROJ_OK && !NFL_ONLY) {
    const evR = await safeFetch(`https://api.the-odds-api.com/v4/sports/basketball_nba/events?apiKey=${OAK}`);   // free
    const ev = evR.j; if (evR.rem != null) left = evR.rem;   // Dec 18 fix: seed the credit floor check before the first paid call
    const games = (Array.isArray(ev) ? ev : []).filter((g) => { const t = new Date(g.commence_time).getTime(); return t > Date.now() + 15 * 60e3 && t < Date.now() + (TOMORROW ? 28 : EARLY ? 18 : Number(env.FP_NBA_HOURS || 14)) * 3600e3; });   // Dec 18: morning run passes 17
    // Dec 14: with the small daily credit cap, fetch each game's props once a day (so later games still get a turn) and keep
    // earlier rows for games already fetched; before this, a run that hit the cap wrote an empty list and the tab went blank.
    led.fp_fetched = led.fp_fetched || {}; for (const d of Object.keys(led.fp_fetched)) if (d < day) delete led.fp_fetched[d];
    const done = (led.fp_fetched[day] ||= []);
    // Dec 18: rows priced before the per-book buttons existed have no books3. Re-fetch those games once (until each row is rebuilt with books3).
    if (!EARLY) { const stale = new Set(prior.filter((r) => r.sport === 'NBA' && !r.books3).map((r) => r.event_id)); for (let i = done.length - 1; i >= 0; i--) if (stale.has(done[i])) done.splice(i, 1); }
    // Dec 16: a 6:50 AM EARLY preview scan looks 18h ahead so tonight's slate shows up in the morning. Its rows are tagged early and are
    // never logged as test picks (stale lines); the regular scans re-fetch each game once within 10h of tip, which replaces them.
    const early = (led.fp_early ||= {}); for (const d of Object.keys(early)) if (d < day) delete early[d];
    const earlyDone = (early[day] ||= []);
    // Dec 16: carried-over bet-button rows were priced once and never re-checked. Re-price them (only their markets, own credit cap) every scan so
    // lines that moved are updated and a prop that is no longer a bet loses its Bet button / PLAY NOW flag.
    const REF_CAP = lastCallCap(Number(env.FP_REFRESH_CAP || 24), 120); led.credits_ref = led.credits_ref || {}; led.credits_ref[day] = led.credits_ref[day] || 0; led.fp_refreshed = led.fp_refreshed || {};
    for (const d of Object.keys(led.credits_ref)) if (d < day) delete led.credits_ref[d];
    // Dec 18: from 5 PM ET, games with 'wait' rows can be re-priced from their own allowance even when the other caps are used up
    const LATE_CAP = lastCallCap(Number(env.FP_LATE_CAP || 20), 80); led.credits_late = led.credits_late || {}; for (const d of Object.keys(led.credits_late)) if (d < day) delete led.credits_late[d]; led.credits_late[day] ||= 0;
    const etMinOf = (t) => { const [h, m] = new Date(t).toLocaleTimeString('en-US', { timeZone: 'America/New_York', hourCycle: 'h23', hour: '2-digit', minute: '2-digit' }).split(':').map(Number); return h * 60 + m; };
    const waitGames = new Set(prior.filter((r) => r.bet_state === 'wait' || r.bet_state === 'now').map((r) => r.event_id));
    led.fp_tip = led.fp_tip || {}; for (const d of Object.keys(led.fp_tip)) if (d < day) delete led.fp_tip[d]; const tipDone = (led.fp_tip[day] ||= []);
    for (const g of games) {
      const isTip = tipScan({ on: env.FP_TIP === '1', id: g.id, soon: tipSoon(g.commence_time), done, tipDone, games: games.map((x) => x.id), used: led.credits[day], cap: DAY_CAP, moreOk: moreOk(led.credits[day], left) && !(left != null && left < FLOOR) });
      if (SETTLE && !isTip && !(waitGames.has(g.id) && tipSoon(g.commence_time))) continue;
      const isRef = !EARLY && !isTip && done.includes(g.id) && refreshedKeep.has(g.id) && Date.now() - (led.fp_refreshed[g.id] || 0) > 20 * 60e3;
      if ((done.includes(g.id) && !isRef && !isTip) || (EARLY && earlyDone.includes(g.id))) continue;
      let useLate = false;
      if (isRef && (LATE || tipSoon(g.commence_time)) && waitGames.has(g.id) && led.credits_ref[day] + 3 > REF_CAP) {   // Dec 18: late re-check allowance
        const lateTip = etMinOf(g.commence_time) >= 1245;   // Dec 23: 12 more re-check credits held for games tipping 8:45 PM ET or later
        if (led.credits_late[day] + refreshedKeep.get(g.id).mks.size > LATE_CAP + (lateTip ? 12 : 0) || (left != null && left < FLOOR)) { console.log('fp: late re-check budget stop'); continue; }
        useLate = true;
      } else if (isRef) { if (led.credits_ref[day] + 3 > REF_CAP || (left != null && left < FLOOR)) { console.log('fp: refresh budget stop'); continue; } }
      else if (led.credits[day] + 4 > DAY_CAP || (left != null && left < FLOOR) || !moreOk(led.credits[day], left)) { console.log('fp: props budget stop'); break; }
      const mkWanted = isRef ? [...refreshedKeep.get(g.id).mks] : Object.keys(MK);
      const r = await safeFetch(`https://api.the-odds-api.com/v4/sports/basketball_nba/events/${g.id}/odds?apiKey=${OAK}&bookmakers=${BOOKS}&markets=${mkWanted.join(',')}&oddsFormat=american&includeLinks=true&includeSids=true`);   // links: no extra credits (Dec 15, for the app's Make bet button)
      if (r.rem != null) left = r.rem; (useLate ? led.credits_late : isRef ? led.credits_ref : led.credits)[day] += r.last;
      if (!r.ok || !r.j) continue;
      if (!EARLY) GAPJ.push(r.j);
      if (!EARLY) recordCloses(g, r.j);   // Dec 18: closing-line tracking
      if (EARLY) earlyDone.push(g.id); else if (isRef) { led.fp_refreshed[g.id] = Date.now(); refreshedNow.add(g.id); }
      const j = r.j, rows0 = rows.length;
      for (const [mkey, [field, , k]] of Object.entries(MK)) {
        if (isRef && !mkWanted.includes(mkey)) continue;
        const by = {}, lk = {};   // player -> line -> book -> {Over, Under}; lk = bet-slip link per player|line|book|side (outcome, else market, else book)
        for (const B of j.bookmakers || []) {
          const m = (B.markets || []).find((x) => x.key === mkey); if (!m) continue;
          for (const o of m.outcomes || []) if (o.point != null) {
            ((((by[o.description] ||= {})[o.point]) ||= {})[B.key] ||= {})[o.name] = o.price;
            lk[`${o.description}|${o.point}|${B.key}|${o.name}`] = o.link || m.link || B.link || null;
          }
        }
        for (const [player, lines] of Object.entries(by)) {
          const fp = P.get(pn(player)); if (!fp) continue;
          const mu = Number(fp[field]), mins = Number(fp.minutes);
          if (!Number.isFinite(mu) || !(mins >= 15)) continue;     // projected out or bit part: skip
          const [line, books] = Object.entries(lines).sort((a, b) => Object.keys(b[1]).length - Object.keys(a[1]).length)[0];   // the line most books use
          const L = Number(line), pr = probOver(mu, L, k);
          const full = Object.entries(books).filter(([, x]) => x.Over && x.Under);
          const mkt = full.length ? median(full.map(([, x]) => imp(x.Over) / (imp(x.Over) + imp(x.Under)))) : null;
          for (const side of ['Over', 'Under']) {
            const offers = Object.entries(books).filter(([, x]) => x[side] && x[side] >= -250 && x[side] <= 250).sort((a, b) => b[1][side] - a[1][side]);
            if (!offers.length) continue;
            const [bk, x] = offers[0], mine = offers.find(([b]) => MINE.includes(b));
            const p = side === 'Over' ? pr.over : pr.under, edge = p * dec(x[side]) - 1;
            const gap = (mu - L) / Math.max(L, 0.5) * (side === 'Over' ? 1 : -1);
            const B3 = {}; for (const b of ['draftkings', 'fanduel', 'fanatics']) if (books[b] && books[b][side] != null) B3[b] = { price: books[b][side], link: lk[`${player}|${line}|${b}|${side}`] || null };   // Dec 18: one button per book, so you can bet where you have funds
            const A3 = {}; for (const b of ['draftkings', 'fanduel', 'fanatics']) if (!B3[b]) { const alt = Object.entries(lines).filter(([l, y]) => Number(l) !== L && y[b]?.[side] != null).sort((u, w) => Math.abs(Number(u[0]) - L) - Math.abs(Number(w[0]) - L))[0]; if (alt) A3[b] = { line: Number(alt[0]), price: alt[1][b][side] }; }   // Dec 31 (user): show all three books; this one is on another line
            rows.push({ sport: 'NBA', game: `${g.away_team} @ ${g.home_team}`, commence_time: g.commence_time, event_id: g.id, player, team: fp.team_id, mk: mkey, stat: field, line: L, side, proj: Number(mu.toFixed(1)), minutes: Number(mins.toFixed(1)),
              gap: Number(gap.toFixed(3)), p_model: Number(p.toFixed(3)), p_market: mkt == null ? null : Number((side === 'Over' ? mkt : 1 - mkt).toFixed(3)),
              best: { book: bk, name: BNAME[bk], price: x[side], link: lk[`${player}|${line}|${bk}|${side}`] || null },
              mine: mine ? { book: mine[0], name: BNAME[mine[0]], price: mine[1][side], edge: Number((p * dec(mine[1][side]) - 1).toFixed(3)), link: lk[`${player}|${line}|${mine[0]}|${side}`] || null } : null,
              edge: Number(edge.toFixed(3)), n_books: Object.keys(books).length, books3: B3, ...(Object.keys(A3).length ? { books3_alt: A3 } : {}), priced_at: new Date().toISOString(), ...(EARLY ? { early: true } : {}) });
            bumpTags(rows[rows.length - 1], fp);
          }
        }
      }
      // Dec 18 fix: a regular scan marks the game done only if it produced rows (props not posted yet -> try again next scan)
      if (isTip) { console.log(`fp: full re-scan before tip, ${g.away_team} @ ${g.home_team}: ${rows.length - rows0} rows, ${r.last} credits`); if (rows.length > rows0) tipDone.push(g.id); }
      if (!EARLY && !isRef && rows.length > rows0) { if (!done.includes(g.id)) done.push(g.id); fetchedNow.add(g.id); led.fp_refreshed[g.id] = Date.now(); }
    }
  }
  // Dec 18 fix (#3): injury-news check, shared by the re-price path and the PLAY NOW pick. Full-name word match; negations don't count as good.
  const bad = /(?<!\b(?:dish(?:es|ed|ing)?|doles?|doled|doling|hand(?:s|ed|ing)?)\s)\bout\b|ruled out|doubtful|questionable|game-time|will not play|won't play|sidelined|\blimited\b|minutes restriction|\brest(ing)?\b|unavailable|not (be )?available|won't be available|\b(will|to) miss\b/i;
  // Dec 25 fix: 'dishing out nine assists' in a game recap was read as 'out' and held back a good prop (Josh Hart). Only dish/dole/hand out is skipped; every other 'out' still counts.
  const good = /off (the )?injury report|\bcleared\b|\bwill play\b|\bavailable\b|\bprobable\b/i;
  const neg = /\b(not|no|never|won't|isn't|wasn't|unlikely|un)\b[\w\s']{0,20}\b(available|cleared|probable|play)\b|\bunavailable\b/i;
  const inj = [...((nbaNews && nbaNews.items) || [])].filter((n) => Date.now() - new Date(String(n.created).replace(' ', 'T') + 'Z') < 36 * 3600e3);
  const flagged = (player) => {
    const re = new RegExp(`\\b${pn(player).replace(/ /g, '\\s+')}\\b`);
    return inj.some((n) => { const t = n.title + ' ' + (n.desc || ''); return re.test(pn(t)) && bad.test(t) && !(good.test(n.title) && !neg.test(n.title)); });
  };
  {   // carry over rows for games fetched earlier today that haven't started
    const fresh = new Set([...rows.map((r) => r.event_id), ...refreshedNow]), reMk = new Map();
    for (const e of refreshedNow) reMk.set(e, refreshedKeep.get(e).mks);
    // Dec 18: play_now / bet_state are now set for every row each scan (below), so nothing is carried here except the rows themselves
    for (const r of prior) {
      if (new Date(r.commence_time).getTime() <= Date.now()) continue;
      if (!fresh.has(r.event_id)) { rows.push(r); continue; }
      if (reMk.has(r.event_id) && !reMk.get(r.event_id).has(r.mk)) rows.push(r);   // markets not re-priced this run stay as they were
    }
  }
  // Dec 22 fix: rows carried from an earlier scan kept the projection they were priced with, so injury updates never reached them.
  // Re-apply the latest FantasyPros projection (free, no credits). The price stays as old as priced_at, so BET NOW still needs a fresh price check.
  if (PROJ_OK) {
    let moved = 0;
    for (const r of rows) {
      if (r.sport !== 'NBA' || !MK[r.mk] || r.proj_at === RUN_START || r.priced_at >= RUN_START) continue;
      const fp = P.get(pn(r.player)), mins = fp ? Number(fp.minutes) : 0, mu = fp ? Number(fp[MK[r.mk][0]]) : NaN;
      if (!Number.isFinite(mins)) continue;
      bumpTags(r, fp);
      if (!Number.isFinite(mu) || mins < 15) { if (r.minutes !== 0) { r.minutes = 0; r.proj_at = RUN_START; moved++; } continue; }   // projected out or bit part: can't qualify
      if (Number(mu.toFixed(1)) === r.proj && Number(mins.toFixed(1)) === r.minutes) continue;
      const pr = probOver(mu, r.line, MK[r.mk][2]), pm = r.side === 'Over' ? pr.over : pr.under;
      r.proj = Number(mu.toFixed(1)); r.minutes = Number(mins.toFixed(1)); r.proj_at = RUN_START;
      r.gap = Number(((mu - r.line) / Math.max(r.line, 0.5) * (r.side === 'Over' ? 1 : -1)).toFixed(3));
      r.p_model = Number(pm.toFixed(3)); r.edge = Number((pm * dec(r.best.price) - 1).toFixed(3));
      if (r.mine) r.mine.edge = Number((pm * dec(r.mine.price) - 1).toFixed(3));
      moved++;
    }
    console.log(`fp: ${moved} carried rows updated to the latest projection`);
  }
  rows.sort((a, b) => b.edge - a.edge);
  {   // Dec 17: stamp when a prop first became a bet-button prop (the app shows "Recommended 10:46 AM ET"); kept while it stays one
    const isBtn = (r) => r.line > MIN_LINE && r.mine && r.mine.edge >= 0.35 && r.gap >= LOG_GAP && r.minutes >= LOG_MIN && r.n_books >= 4;
    const pk = new Map(prior.map((r) => [`${r.event_id}|${r.player}|${r.mk}|${r.side}|${r.line}`, r]));
    for (const r of rows) {
      if (!isBtn(r)) { delete r.rec_at; continue; }
      const o = pk.get(`${r.event_id}|${r.player}|${r.mk}|${r.side}|${r.line}`);
      r.rec_at = (o && o.rec_at) || (o && isBtn(o) && o.priced_at) || r.priced_at || new Date().toISOString();
    }
  }
  // Dec 25: the injury hold is now in auto/prop_injury.mjs (own regulars only, settled within 75 min of tip). Older notes:
  // Dec 18 (user-approved): BET NOW only for bet-button props with no injury questions on either team. Questionable players, or teammates
  // whose status could change his minutes, wait for the late-afternoon update (5 PM ET+); then the row becomes 'now' if the player himself is
  // clear and the re-checked price still passes. Fields per bet-button row: bet_state 'now'|'wait'|'out', wait_reason, bet_now_at, bet_note.
  for (const [k, e] of Object.entries(led.inj_held || {})) if (Date.now() - e.held > 36 * 3600e3) delete led.inj_held[k];
  const nowKeys = [], limNear = [];   // limNear: props held only by the live price limit (paper test)
  let pinN = null;   // Dec 21 (user): every NBA prop is compared with Pinnacle's current line. Shown on the card; never changes bet_state (it blocked worse prices for part of Dec 28).
  try { const PP = await pinProps('NBA', cn); try { gapObserve(GAPJ, PP.ok ? PP : null, cn); } catch (e) { console.log('gap test error', String(e).slice(0, 120)); } if (PP.ok) { pinN = 0; for (const r of rows) { r.pin = pinCheck(r, PP, cn); if (r.pin) pinN++; } } else for (const r of rows) delete r.pin; console.log(`pinnacle check NBA: ${PP.ok ? `${PP.map.size} props posted, ${pinN} of ${rows.length} rows matched` : 'feed unavailable'}`); } catch (e) { console.log('pinnacle check error', String(e).slice(0, 100)); }
  {
    const projTs = proj && proj.last_updated_ts ? proj.last_updated_ts * 1000 : null;
    const teams = new Map(); for (const t of (espnInj && espnInj.injuries) || []) teams.set(tnick(t.displayName), t);
    const pkPrior = new Map(prior.map((r) => [`${r.event_id}|${r.player}|${r.mk}|${r.side}|${r.line}`, r]));
    const placedSide = {}; for (const [k, c] of Object.entries(read('bet_checks.json', {}).checks || {})) if (k.startsWith('fp|') && c.placed_at) { const q = k.slice(3).split('|'); placedSide[`${q[0]}|${q[1]}|${q[4]}`] = q[2]; }   // never suggest the other side of a bet you already made
    const hm = new Date().toLocaleTimeString('en-US', { timeZone: 'America/New_York', hour: 'numeric', minute: '2-digit' });
    const short = (a) => a.slice(0, 3).join(', ') + (a.length > 3 ? ` +${a.length - 3} more` : '');
    for (const r of rows) {
      const clear = () => { for (const k of ['bet_state', 'wait_reason', 'bet_now_at', 'bet_note', 'play_now', 'stake', 'stake_u', 'old_rule_hold', 'fyi', 'paper_only', 'paper_why']) delete r[k]; };
      const ps = placedSide[`${r.event_id}|${r.player}|${r.mk}`];
      if (r.early && isBBrow(r) && !(ps && ps !== r.side)) { clear(); r.bet_state = 'wait'; r.play_now = false; r.wait_reason = 'Preview only: price and injuries get re-checked on game day'; continue; }   // Dec 24 fix: without a state the app showed a plain Bet button on previews
      if (r.early || !isBBrow(r) || (ps && ps !== r.side)) { clear(); continue; }
      const o = pkPrior.get(`${r.event_id}|${r.player}|${r.mk}|${r.side}|${r.line}`);
      let state, reason = null, note = null, question = false;
      if (!espnInj) { state = 'wait'; reason = 'ESPN injury report unavailable this run'; }
      else {
        const [aw, hmT] = String(r.game).split(' @ '), me = cn(r.player), list = {}, late = tipSoon(r.commence_time);
        let self = null;
        for (const tn of [aw, hmT]) {
          const L = (list[nickKey(tn)] = []), t = teams.get(tnick(tn)); if (!t) continue;
          const ab = t.abbreviation || String(tn).split(' ').pop();
          for (const e of t.injuries || []) {
            const who = e.athlete && e.athlete.displayName; if (!who) continue;
            const c = injClass(e), name = cn(who), label = `${who} (${ab})`;
            if (name === me) { self = c; continue; }
            if (c === 'question') L.push({ name, label, kind: 'question' });
            else if (c === 'out') { const dt = Date.parse(e.date); if (Number.isFinite(dt) && (projTs ? dt > projTs : Date.now() - dt < 18 * 3600e3)) L.push({ name, label, kind: 'fresh' }); }
          }
        }
        const X = injSplit({ me, teams: list, avgs: AVG, projMin: (n) => { const p = P.get(pn(n)); return p ? Number(p.minutes) : null; } });
        const teamQ = [...(X.hold.q.length ? [`Questionable: ${short(X.hold.q)}`] : []), ...(X.hold.fresh.length ? [`new absence: ${short(X.hold.fresh)}`] : [])].join('; ');
        question = X.hold.q.length > 0;
        r.old_rule_hold = X.all.length > 0 && !LATE;   // would the old rule still be holding this? (for the separate record)
        if (self === 'out') { state = 'out'; reason = `${r.player} is out`; }
        else if (self === 'question') { state = 'wait'; reason = `${r.player} questionable`; }
        else if (!late && flagged(r.player)) { state = 'wait'; reason = `${r.player}: injury news (FantasyPros)`; }   // Dec 18: extra pre-5 PM caution from FP news
        else if (r.p_market == null || r.p_market * dec(r.mine.price) - 1 < PRICE_GATE - 1e-9) { state = 'wait'; reason = r.p_market == null ? 'No fair market price to compare with' : `Price is ${(-100 * (r.p_market * dec(r.mine.price) - 1)).toFixed(1)}% worse than the market's fair price (limit ${Math.round(-100 * PRICE_GATE)}%)`;
          if ((!teamQ || late) && Date.now() - Date.parse(r.priced_at) < 60 * 60e3 && limWorse(r, dec) != null) limNear.push(r); }   // same freshness and injury rules as Bet Now
        // Dec 21 fix: a prop only turns into BET NOW on a price checked in the last 60 min (Dec 20: three alerts went out on 3.5-hour-old prices).
        else if (!teamQ && Date.now() - Date.parse(r.priced_at) < 60 * 60e3) state = 'now';   // Dec 21 (2): rows already 'now' must meet the 60-min rule too (they stayed BET NOW on prices up to 8 h old)
        else if (!teamQ) { state = 'wait'; reason = 'Injuries are clear, but the price has not been re-checked in the last hour'; }
        else if (late && Date.now() - Date.parse(r.priced_at) < 60 * 60e3) { state = 'now'; note = `still questionable close to tip: ${teamQ}`; }
        else { state = 'wait'; reason = teamQ + (late ? ' (price not re-checked in the last hour)' : ''); }
        if (state === 'now' && X.note.length) r.fyi = `Injury news that does not hold this bet: ${short(X.note)}`; else delete r.fyi;   // Dec 28: plain note, was shown as a warning
      }
      try {   // Dec 20: picks the user told Claude to skip (fp_manual_skip.json) stay 'out' for that day
        const etDay = new Date().toLocaleDateString('en-CA', { timeZone: 'America/New_York' });
        const skipWhy = (JSON.parse(fs.readFileSync('fp_manual_skip.json', 'utf8'))[etDay] || {})[`${r.player}|${r.mk}|${r.side}|${r.line}`];
        if (skipWhy) { state = 'out'; reason = skipWhy; r.manual_skip = true; note = null; }
      } catch (e) { /* no skip file */ }
      r.bet_state = state; r.play_now = state === 'now';
      {   // Dec 31 (user yes): held for a questionable key teammate and cleared under 2 h before tip = paper (prop_injury.mjs lateClear). Remembered per player, stat and side, so a moved line does not lose it
        const k = `${r.event_id}|${r.player}|${r.mk}|${r.side}`, H = (led.inj_held ||= {}), v = lateClear(H[k], { state, question: question && (state === 'now' || /^Questionable:/.test(reason || '')), tip: new Date(r.commence_time).getTime() });
        if (v.e) H[k] = v.e; if (v.paper) { r.paper_only = true; r.paper_why = 'Held for a questionable teammate until under 2 hours before tip'; } else { delete r.paper_only; delete r.paper_why; }
      }
      if (reason) r.wait_reason = reason; else delete r.wait_reason;
      if (note) r.bet_note = note; else delete r.bet_note;
      if (state === 'now') {
        r.stake = PROPS_HALF ? '$15' : '$30'; r.stake_u = PROPS_HALF ? 0.5 : 1;   // Dec 21 (user): a full bet is $30. Dec 23 (user yes): NBA props were half bets. Dec 31 (user): $30 that day, bumped ones too (bet_rules.mjs propsFull)
        if (FP_PAPER || r.paper_only) { delete r.stake; delete r.stake_u; }
        if (r.bumped) { r.bet_note = `${r.bet_note ? r.bet_note + '. ' : ''}My backup bump is in this number (${r.bumped.join(', ')} out)`; }
        r.bet_now_at = (o && o.bet_now_at) || new Date().toISOString();
        if (r.priced_at >= RUN_START) r.checked_live = `${hm} ET: ${BNAME[r.mine.book]} ${r.mine.price > 0 ? '+' : ''}${r.mine.price}`;
        nowKeys.push(r);
      } else { delete r.stake; delete r.stake_u; if (o && o.bet_now_at) r.bet_now_at = o.bet_now_at; else delete r.bet_now_at; }
    }
    console.log(`fp bet-now: ${rows.filter((r) => r.bet_state === 'now').length} now, ${rows.filter((r) => r.bet_state === 'wait').length} wait, ${rows.filter((r) => r.bet_state === 'out').length} out (ESPN injuries ${espnInj ? 'ok' : 'unavailable'}, ${SETTLE ? 'settle run' : 'scan'}, usual minutes ${AVG ? Object.keys(AVG).length + ' teams' : 'missing'})`);
  }
  try { const n = limitLog({ led, near: limNear.filter((r) => r.bet_state === 'wait'), now: nowKeys, day, dec }); console.log(`price-limit paper test: ${limNear.length} held only by price, ${n} logged`); } catch (e) { console.log('limit test error', String(e).slice(0, 120)); }
  // ---- NFL: most accurate analysts vs the props (games in the next 9 hours) ----
  const nflRows = []; let nflInfo = null;
  led.credits_nfl = led.credits_nfl || {}; led.credits_nfl[day] = led.credits_nfl[day] || 0;
  const nflR = OAK ? await safeFetch(`https://api.the-odds-api.com/v4/sports/americanfootball_nfl/events?apiKey=${OAK}`) : { j: [] };   // Dec 18 fix: safe + seeds left
  const nflEv = nflR.j; if (nflR.rem != null) left = nflR.rem;
  const nflGames = (!SETTLE && Array.isArray(nflEv) ? nflEv : []).filter((g) => { const t = new Date(g.commence_time).getTime(); return t > Date.now() + 15 * 60e3 && t < Date.now() + Number(env.FP_NFL_HOURS || 9) * 3600e3; });   // Dec 18: morning run passes 16
  if (nflGames.length) {
    const yr = new Date().getFullYear() - (new Date().getMonth() >= 6 ? 0 : 1);
    await sleep(2000); const ex = await fpGet(`/nfl/${yr}/rankings/experts?type=weekly`);
    const acc = (e) => (e.accuracy_weekly && e.accuracy_weekly.ALL) || (e.accuracy_weekly_last_season && e.accuracy_weekly_last_season.ALL) || null;
    const top = ((ex && ex.experts) || []).filter(acc).sort((a, b) => acc(a) - acc(b)).slice(0, NFL_TOP);
    const week = ex && ex.week;
    const fresh = (e, pos) => { const t = (e.positions || {})[pos]; return !!t && Date.now() - Date.parse(String(t).replace(' ', 'T') + 'Z') < 6 * 86400e3; };
    const topIds = new Set(top.map((e) => e.expert_id));
    let restN = 0;
    if (top.length && week) {
      const R = new Map();   // player -> ranks
      for (const pos of Object.keys(NFL_POS)) {
        const tp = top.filter((e) => fresh(e, pos)), rs = ((ex && ex.experts) || []).filter((e) => !topIds.has(e.expert_id) && e.default && e.default[pos] && fresh(e, pos));
        console.log(`NFL ${pos}: ${tp.length} top analysts updated, ${rs.length} others on the default panel`);
        if (tp.length < 5 || rs.length < 5) continue;
        restN = Math.max(restN, rs.length);
        await sleep(2000); const a = await fpGet(`/nfl/${yr}/consensus-rankings?position=${pos}&type=weekly&scoring=PPR&week=${week}&filters=${rs.map((e) => e.expert_id).join(':')}`);
        await sleep(2000); const t = await fpGet(`/nfl/${yr}/consensus-rankings?position=${pos}&type=weekly&scoring=PPR&week=${week}&filters=${tp.map((e) => e.expert_id).join(':')}`);
        const T = new Map(((t && t.players) || []).map((p) => [p.player_id, p]));
        for (const p of (a && a.players) || []) {
          const q = T.get(p.player_id); if (!q) continue;
          R.set(pn(p.player_name), { pos, team: p.player_team_id, rank_all: Number(p.rank_ecr), rank_top: Number(q.rank_ecr), n_all: a.total_experts, n_top: t.total_experts });
        }
      }
      nflInfo = { week: Number(week), rest: restN, analysts: top.map((e) => ({ name: e.name, source: e.source, rank: acc(e) })), ranked: R.size };
      for (const g of nflGames) {
        if (led.credits_nfl[day] + 3 > NFL_DAY_CAP || (left != null && left < FLOOR)) { console.log('fp: NFL props budget stop'); break; }
        const r = await safeFetch(`https://api.the-odds-api.com/v4/sports/americanfootball_nfl/events/${g.id}/odds?apiKey=${OAK}&bookmakers=${BOOKS}&markets=${Object.keys(NFL_MKT).join(',')}&oddsFormat=american`);
        if (r.rem != null) left = r.rem; led.credits_nfl[day] += r.last;   // Dec 18 fix: safeFetch
        if (!r.ok || !r.j) continue;
        const j = r.j;
        for (const mkey of Object.keys(NFL_MKT)) {
          const by = {};
          for (const B of j.bookmakers || []) {
            const m = (B.markets || []).find((x) => x.key === mkey); if (!m) continue;
            for (const o of m.outcomes || []) if (o.point != null) ((((by[o.description] ||= {})[o.point]) ||= {})[B.key] ||= {})[o.name] = o.price;
          }
          for (const [player, lines] of Object.entries(by)) {
            const k = R.get(pn(player)); if (!k || NFL_POS[k.pos] !== mkey || !(k.n_all >= 5) || !(k.n_top >= 5)) continue;   // each player's main yardage prop only
            const move = k.rank_all - k.rank_top; if (!move) continue;
            const side = move > 0 ? 'Over' : 'Under';
            const [line, books] = Object.entries(lines).sort((a, b) => Object.keys(b[1]).length - Object.keys(a[1]).length)[0];
            const full = Object.entries(books).filter(([, x]) => x.Over && x.Under);
            const mkt = full.length ? median(full.map(([, x]) => imp(x.Over) / (imp(x.Over) + imp(x.Under)))) : null;
            const offers = Object.entries(books).filter(([, x]) => x[side] && x[side] >= -250 && x[side] <= 250).sort((a, b) => b[1][side] - a[1][side]);
            if (!offers.length) continue;
            const [bk, x] = offers[0], mine = offers.find(([b]) => MINE.includes(b));
            nflRows.push({ sport: 'NFL', game: `${g.away_team} @ ${g.home_team}`, commence_time: g.commence_time, event_id: g.id, player, team: k.team, pos: k.pos,
              mk: mkey, line: Number(line), side, rank_all: k.rank_all, rank_top: k.rank_top, n_all: k.n_all, n_top: k.n_top, move: Math.abs(move), rel: Number((Math.abs(move) / k.rank_all).toFixed(3)),
              in_depth: Math.min(k.rank_all, k.rank_top) <= NFL_DEPTH[k.pos],
              p_market: mkt == null ? null : Number((side === 'Over' ? mkt : 1 - mkt).toFixed(3)),
              best: { book: bk, name: BNAME[bk], price: x[side] }, mine: mine ? { book: mine[0], name: BNAME[mine[0]], price: mine[1][side] } : null, n_books: Object.keys(books).length });
          }
        }
      }
    }
  }
  {   // Dec 21 fix: NFL rows from an earlier scan stay until kickoff when this scan didn't re-fetch that game (outside the hour window or credit cap reached); before, the list went blank
    const got = new Set(nflRows.map((r) => r.event_id));
    for (const r of read('fp_today.json', {}).nfl_rows || []) if (!got.has(r.event_id) && new Date(r.commence_time).getTime() > Date.now()) nflRows.push(r);
  }
  if (nflRows.length) try { const PP = await pinProps('NFL', cn); if (PP.ok) for (const r of nflRows) r.pin = pinCheck(r, PP, cn); } catch (e) { console.log('pinnacle check NFL error', String(e).slice(0, 100)); }
  nflRows.sort((a, b) => (b.in_depth - a.in_depth) || (b.rel - a.rel));
  {   // log the biggest disagreements between the 10 most accurate analysts and everyone
    const have = new Set(led.picks.map((p) => p.pick_id));
    let n = led.picks.filter((p) => p.pick_id.startsWith(`fpn_${day}_`)).length;
    for (const r of nflRows) {
      if (n >= NFL_PER_DAY) break;
      if (!r.in_depth || r.move < NFL_MOVE || r.rel < NFL_REL || r.n_books < 3) continue;
      const id = `fpn_${day}_${pn(r.player).replace(/ /g, '_')}_${r.mk}_${r.side}`;
      if (have.has(id)) continue; have.add(id);
      led.picks.push({ pick_id: id, ...r, logged_at: new Date().toISOString(), status: 'OPEN', pnl: 0 }); n++;
    }
  }
  // Dec 21: picks logged before Pinnacle posted get the first Pinnacle line we see (pin_first); the one at logging time stays in p.pin
  for (const p of led.picks) if (p.status === 'OPEN' && !p.pin && !p.pin_first) { const r = rows.find((x) => x.pin && x.event_id === p.event_id && x.player === p.player && x.mk === p.mk && x.side === p.side && x.line === p.line); if (r) p.pin_first = r.pin; }
  // log the strongest gaps as a test (once per player/stat/side/day)
  const have = new Set(led.picks.map((p) => p.pick_id));
  let today = led.picks.filter((p) => p.pick_id.startsWith(`fp_${day}_`)).length;
  for (const r of [...rows].sort((a, b) => b.gap - a.gap)) {
    if (today >= LOG_PER_DAY) break;
    if (r.early) continue;   // preview-scan rows are not logged
    if (r.proj_at && Date.now() - Date.parse(r.priced_at) > 60 * 60e3) continue;   // Dec 22: new projection on an old price is not a test pick
    if (r.edge < LOG_EDGE || r.gap < LOG_GAP || r.minutes < LOG_MIN || r.n_books < 4) continue;
    const id = `fp_${day}_${pn(r.player).replace(/ /g, '_')}_${r.mk}_${r.side}`;
    if (have.has(id)) continue; have.add(id);
    led.picks.push({ pick_id: id, ...r, logged_at: new Date().toISOString(), status: 'OPEN', pnl: 0 }); today++;
  }
  // Dec 25: props the old injury rule would have held get their own record (new_rule: true). Reviewed at 100 graded.
  for (const r of nowKeys) if (r.old_rule_hold) {
    const id = `fp_${day}_${pn(r.player).replace(/ /g, '_')}_${r.mk}_${r.side}`; let p = led.picks.find((x) => x.pick_id === id);
    if (!p) { have.add(id); led.picks.push(p = { pick_id: id, ...r, logged_at: new Date().toISOString(), status: 'OPEN', pnl: 0 }); }
    if (p.status === 'OPEN' && !p.new_rule) Object.assign(p, { new_rule: true, new_rule_at: new Date().toISOString(), new_rule_price: r.mine.price, new_rule_line: r.line });
  }
  // Dec 31 (user): every pick that passes all the rules while they are paper gets its own record (fp_paper: true), at the price seen then.
  for (const r of nowKeys) if (FP_PAPER || r.paper_only) {
    const id = `fp_${day}_${pn(r.player).replace(/ /g, '_')}_${r.mk}_${r.side}`; let p = led.picks.find((x) => x.pick_id === id);
    if (!p) { have.add(id); led.picks.push(p = { pick_id: id, ...r, logged_at: new Date().toISOString(), status: 'OPEN', pnl: 0 }); }
    if (p.status === 'OPEN' && !p.fp_paper) Object.assign(p, { fp_paper: true, ...(r.paper_only ? { inj_paper: true } : {}), fp_paper_at: new Date().toISOString(), fp_paper_price: r.mine.price, fp_paper_line: r.line, fp_paper_p_market: r.p_market ?? null });
  }
  // Dec 26: live bets the old 2% limit would have blocked (2-3% worse than fair) get their own record (limit3: true). Reviewed at 100 graded.
  for (const r of nowKeys) { const ev = limWorse(r, dec); if (ev == null || ev >= -0.02 - 1e-9) continue;
    const id = `fp_${day}_${pn(r.player).replace(/ /g, '_')}_${r.mk}_${r.side}`; let p = led.picks.find((x) => x.pick_id === id);
    if (!p) { have.add(id); led.picks.push(p = { pick_id: id, ...r, logged_at: new Date().toISOString(), status: 'OPEN', pnl: 0 }); }
    if (p.status === 'OPEN' && !p.limit3) Object.assign(p, { limit3: true, limit3_at: new Date().toISOString(), limit3_price: r.mine.price, limit3_line: r.line, limit3_ev: Number(ev.toFixed(4)) });
  }
  try { console.log('minutes paper test: ' + minutesTag({ picks: led.picks, last3: AVG ? bumpToday.last3 : null, now: nowKeys, day, cn }) + ' Unders tagged'); } catch (e) { console.log('minutes test error', String(e).slice(0, 120)); }
  // Dec 20 PAPER TEST: 3-book props that pass every other recommendation rule. Not a bet recommendation; graded separately (paper:'3-book')
  // so we can decide whether the 4-book minimum should drop to 3. Capped at 10 per day.
  let paperToday = led.picks.filter((p) => p.pick_id.startsWith(`fp3_${day}_`)).length;
  for (const r of [...rows].sort((a, b) => b.gap - a.gap)) {
    if (paperToday >= 10) break;
    if (r.early || (r.proj_at && Date.now() - Date.parse(r.priced_at) > 60 * 60e3) || r.n_books !== 3 || !r.mine || r.line < 3 || r.mine.edge < 0.35 || r.gap < LOG_GAP || r.minutes < LOG_MIN) continue;
    const id = `fp3_${day}_${pn(r.player).replace(/ /g, '_')}_${r.mk}_${r.side}`;
    if (have.has(id)) continue; have.add(id);
    led.picks.push({ pick_id: id, ...r, logged_at: new Date().toISOString(), status: 'OPEN', pnl: 0, paper: '3-book' }); paperToday++;
  }
  let lastAlert = read('fp_today.json', {}).last_alert_at || null;   // Dec 26: when the last prop alert went out (the app checks that it arrived)
  let alertError = null;   // Dec 21: shown in the app when a prop alert could not be delivered
  const injury = (n) => /injur|out |ruled out|questionable|doubtful|sidelined|day-to-day|will not play|won't play|status/i.test(n.title + ' ' + (n.desc || '')) || (n.categories || []).some((c) => /injur/i.test(c));
  const news = (src, sport) => ((src && src.items) || []).map((n) => ({ sport, created: n.created, team: n.team_id, title: n.title, desc: n.desc, impact: n.impact, injury: injury(n), link: n.link }));
  // Dec 18: one discreet push per scan when props NEWLY became BET NOW (dedupe per day by player|mk|side|line). Alerts 6:58 AM - 11:45 PM ET. Never bets.
  try {
    const NOTIFY = read('auto/notify.json', {}), NTFY = env.NTFY_TOPIC || NOTIFY.ntfy_topic;
    led.fp_alerted = led.fp_alerted || {}; for (const d of Object.keys(led.fp_alerted)) if (d < day) delete led.fp_alerted[d];
    const sent = (led.fp_alerted[day] ||= []);
    const fresh = nowKeys.filter((r) => !r.paper_only && new Date(r.commence_time) - Date.now() > 10 * 60e3 && !sent.includes(`${r.player}|${r.mk}|${r.side}|${r.line}`) && !sent.includes(`${r.player}|${r.mk}|${r.side}`)
      && !led.picks.some((p) => p.user_placed && p.event_id === r.event_id && cn(p.player) === cn(r.player) && p.mk === r.mk && p.side === r.side));   // Dec 21 fix: no second alert for a prop already bet when only the line moved
    const hm = new Date().toLocaleTimeString('en-US', { timeZone: 'America/New_York', hour: 'numeric', minute: '2-digit' });
    let pushed = false;
    const worse = fresh.filter((r) => r.pin && r.pin.ev != null && r.pin.ev < -0.07).length, pinNote = worse ? `, ${worse} priced worse than Pinnacle` : '';
    if (FP_PAPER && fresh.length) console.log(`fp paper: ${fresh.length} new paper picks, no alert`);
    if (!FP_PAPER && fresh.length && NTFY && NOTIFY.alerts !== 'paused' && etMinNow >= 418 && etMinNow < 1425) {
      const res = NOTIFY.ntfy === 'off' ? { ok: true } : await fetch(`https://ntfy.sh/${NTFY}`, { method: 'POST', body: `Props: ${fresh.length} bet now (sent ${hm} ET)${pinNote}. Tap to see.`, headers: { Title: NOTIFY.title || 'Message', Priority: 'high', Click: NOTIFY.app_click || NOTIFY.app_url || 'https://random228967.github.io/Cbb-/' } });
      const pr = await pushSend({ title: NOTIFY.title || 'Message', body: `Props: ${fresh.length} bet now (sent ${hm} ET)${pinNote}. Tap to see.`, url: NOTIFY.app_click || NOTIFY.app_url || 'https://random228967.github.io/Cbb-/' });
      console.log(pr); if (/sent [1-9]/.test(pr)) lastAlert = new Date().toISOString(); pushed = /sent [1-9]/.test(pr) || (NOTIFY.ntfy !== 'off' && res.ok);
      if (!pushed) { console.error('::error::prop alert NOT delivered: ' + pr); alertError = { at: new Date().toISOString(), why: pr.slice(0, 80) }; }
    }
    if (pushed || !fresh.length) for (const r of fresh) sent.push(`${r.player}|${r.mk}|${r.side}|${r.line}`);   // not pushed (paused / hours / failure): try again next scan
    console.log(`fp bet-now alert: ${fresh.length} newly bet now, push ${pushed ? 'sent' : 'not sent'}`);
  } catch (e) { console.log('fp bet-now alert error', String(e).slice(0, 120)); }
  const out = { paper: FP_PAPER, alert_error: alertError, last_alert_at: lastAlert, generated_at: new Date().toISOString(), proj_updated: proj && proj.last_updated_ts ? new Date(proj.last_updated_ts * 1000).toISOString() : null, proj_count: proj ? proj.count : 0,
    rows: rows.filter((r, i) => i < 60 || r.bet_state), rows_total: rows.length, nfl: nflInfo || read('fp_today.json', {}).nfl || null, nfl_rows: nflRows.slice(0, 80), news: [...news(nbaNews, 'NBA'), ...news(nflNews, 'NFL')].sort((a, b) => String(b.created).localeCompare(String(a.created))).slice(0, 60) };
  fs.writeFileSync('fp_today.json', JSON.stringify(out));
  console.log(`fp scan: ${P.size} projections, ${rows.length} prop comparisons, NFL ${nflGames.length} games / ${nflRows.length} ranked players with props (week ${nflInfo && nflInfo.week}, ranked ${nflInfo && nflInfo.ranked}), ${led.picks.filter((p) => p.status === 'OPEN').length} open test picks, credits today ${led.credits[day]}+${led.credits_nfl[day]}, left ${left}`);
}

// Dec 14: props the user ticked "I made this bet" in the app (bet_checks.json, key 'fp|event|player|side|line|mk', with the card's row).
// A matching test pick gets user_placed; otherwise the row is added as user_only so it's graded too (kept out of the test records).
{
  const checks = read('bet_checks.json', { checks: {} }).checks || {};
  const key = (x) => [x.event_id, x.player, x.side, x.line, x.mk].join('|');
  for (const [k, c] of Object.entries(checks)) {
    if (!k.startsWith('fp|') || !c.row) continue;
    let p = led.picks.find((x) => key(x) === k.slice(3));
    if (!p && c.placed_at) {
      const r = c.row;
      p = { ...r, pick_id: `fpu_${String(r.commence_time).slice(0, 10)}_${String(r.player).toLowerCase().replace(/[^a-z]+/g, '_')}_${r.mk}_${r.side}_${r.line}`, user_only: true, logged_at: c.placed_at, status: 'OPEN', pnl: 0 };
      if (!p.best && p.mine) p.best = p.mine;
      led.picks.push(p);
    }
    if (p) { p.user_placed = !!c.placed_at; p.user_placed_at = c.placed_at || null; }
    if (p && c.placed_at && c.row.mine && c.row.mine.price != null) { p.mine = { ...(p.mine || {}), ...c.row.mine }; if (c.stake_usd) p.stake_usd = c.stake_usd; }   // Dec 17: your real book + price (and $ stake) are what get graded
  }
}
// Dec 18: MODE=close (~6:35 PM and ~9:35 PM ET): for NBA games tipping within 75 min that have OPEN fp picks, fetch the picks' markets and
// record the closing line/price (recordCloses). Own cap FP_CLOSE_CAP (default 16 credits/day), never below FLOOR.
if (MODE === 'close') {
  const day = etDay(), CLOSE_CAP = lastCallCap(paidCloseCap(Number(env.FP_CLOSE_CAP ?? 10)), 60)   /* Dec 22: 16 -> 10, credit budget */;
  led.credits_close = led.credits_close || {}; for (const d of Object.keys(led.credits_close)) if (d < day) delete led.credits_close[d]; led.credits_close[day] ||= 0;
  const openBy = new Map(); for (const p of led.picks) if (p.status === 'OPEN' && (!p.sport || p.sport === 'NBA') && MK[p.mk] && p.event_id) (openBy.get(p.event_id) || openBy.set(p.event_id, new Set()).get(p.event_id)).add(p.mk);
  let games = [], left = null, fetched = 0, recorded = 0;
  if (OAK && openBy.size) {
    const evR = await safeFetch(`https://api.the-odds-api.com/v4/sports/basketball_nba/events?apiKey=${OAK}`); if (evR.rem != null) left = evR.rem;   // free
    games = (Array.isArray(evR.j) ? evR.j : []).filter((g) => openBy.has(g.id) && new Date(g.commence_time).getTime() > Date.now() && new Date(g.commence_time).getTime() <= Date.now() + 75 * 60e3);
    for (const g of games) {
      const mks = [...openBy.get(g.id)];
      if (led.credits_close[day] + mks.length > CLOSE_CAP || (left != null && left < FLOOR)) { console.log('fp close: budget stop'); break; }
      const r = await safeFetch(`https://api.the-odds-api.com/v4/sports/basketball_nba/events/${g.id}/odds?apiKey=${OAK}&bookmakers=${BOOKS}&markets=${mks.join(',')}&oddsFormat=american`);
      if (r.rem != null) left = r.rem; led.credits_close[day] += r.last; fetched++;
      if (r.ok && r.j) { GAPJ.push(r.j); recorded += recordCloses(g, r.j); }
    }
  }
  try {   // Dec 21: Pinnacle's closing prop price, free, for every open NBA pick tipping within 75 min (also when the credit cap stopped the fetch above)
    const PP = await pinProps('NBA', cn); let k = 0; try { gapObserve(GAPJ, PP.ok ? PP : null, cn); } catch (e) { console.log('gap test error', String(e).slice(0, 120)); }
    if (PP.ok) for (const p of [...led.picks, ...(led.limit_test || [])]) { const t = new Date(p.commence_time) - Date.now(); if (p.status !== 'OPEN' || (p.sport && p.sport !== 'NBA') || !(t > 0 && t <= 75 * 60e3)) continue; const c = pinCheck(p, PP, cn); if (c) { p.pin_close = c; k++; } }
    console.log(`pinnacle prop closes recorded: ${k}`);
  } catch (e) { console.log('pinnacle close error', String(e).slice(0, 100)); }
  console.log(`fp close: ${openBy.size} events with open picks, ${games.length} tipping within 75 min, ${fetched} fetched, ${recorded} closes recorded, credits today ${led.credits_close[day]}/${CLOSE_CAP}, left ${left}`);
}
if (MODE === 'grade') {
  // Dec 16: NBA picks are graded as soon as ESPN marks the game final (it was 3.5 h after tip); NFL keeps 3.5 h
  const open = [...led.picks, ...(led.limit_test || [])].filter((p) => p.status === 'OPEN' && new Date(p.commence_time).getTime() < Date.now() - (p.sport === 'NFL' ? 3.5 : 2.25) * 3600e3);
  const isNfl = (p) => p.sport === 'NFL';
  const days = [...new Set(open.filter((p) => !isNfl(p)).map((p) => etDay(new Date(p.commence_time)).replace(/-/g, '')))];
  for (const d of gapDays(etDay)) if (!days.includes(d)) days.push(d);
  const nflDays = [...new Set(open.filter(isNfl).map((p) => etDay(new Date(p.commence_time)).replace(/-/g, '')))];
  const stats = {}, ini = {};
  for (const d of days) {
    const sb = await getJson(`https://site.api.espn.com/apis/site/v2/sports/basketball/nba/scoreboard?dates=${d}`) || {};   // Dec 18 fix: safe
    for (const e of sb.events || []) {
      if (!e.competitions?.[0]?.status?.type?.completed) continue;
      const s = await getJson(`https://site.api.espn.com/apis/site/v2/sports/basketball/nba/summary?event=${e.id}`) || {};
      for (const team of s.boxscore?.players || []) for (const grp of team.statistics || []) {
        const lab = grp.labels || [];
        for (const a of grp.athletes || []) {
          if (!a.stats || !a.stats.length) continue;
          const v = (k) => { const i = lab.indexOf(k); return i < 0 ? null : a.stats[i]; };
          const nm = cn(a.athlete?.displayName), w = nm.split(' ');
          (ini[`${d}|${w[0][0]}|${w[w.length - 1]}`] ||= []).push(nm);   // Dec 18 fix: first-initial + last-name fallback index
          stats[`${d}|${nm}`] = { PTS: Number(v('PTS')), REB: Number(v('REB')), AST: Number(v('AST')), '3PT': v('3PT') ? Number(String(v('3PT')).split('-')[0]) : null };
        }
      }
    }
  }
  try { gapGrade(stats, etDay, cn); } catch (e) { console.log('gap grade error', String(e).slice(0, 120)); }
  const nfl = {};   // day|player -> { passing:{YDS}, rushing:{YDS}, receiving:{REC,YDS} }  (player in the box but not in a group = 0)
  for (const d of nflDays) {
    const sb = await getJson(`https://site.api.espn.com/apis/site/v2/sports/football/nfl/scoreboard?dates=${d}`) || {};   // Dec 18 fix: safe
    for (const e of sb.events || []) {
      if (!e.competitions?.[0]?.status?.type?.completed) continue;
      const s = await getJson(`https://site.api.espn.com/apis/site/v2/sports/football/nfl/summary?event=${e.id}`) || {};
      for (const team of s.boxscore?.players || []) for (const grp of team.statistics || []) {
        const lab = grp.labels || [];
        for (const a of grp.athletes || []) {
          const k = `${d}|${cn(a.athlete?.displayName)}`, o = (nfl[k] ||= {});
          const row = {}; lab.forEach((l, i) => { row[l] = Number(String(a.stats?.[i] ?? '').replace(/,/g, '')); });
          o[grp.name] = row;
        }
      }
    }
  }
  let graded = 0;
  // Dec 18 fix: never auto-VOID a bet you placed (name mismatch / zero-catch WR would void real money): REVIEW + note instead
  const noResult = (p, why) => { if (Date.now() - new Date(p.commence_time) <= 48 * 3600e3) return; if (p.user_placed || p.user_only) { p.status = 'REVIEW'; p.note = `${why}; your bet, check the result by hand`; } else { p.status = 'VOID'; p.note = why; } };
  for (const p of open.filter(isNfl)) {
    const st = nfl[`${etDay(new Date(p.commence_time)).replace(/-/g, '')}|${cn(p.player)}`];
    if (!st) { noResult(p, 'not in the box score (did not play, or no catches/carries?)'); continue; }
    const [grp, lab] = NFL_MKT[p.mk], val = st[grp] ? st[grp][lab] : 0;
    if (!Number.isFinite(val)) continue;
    const m = p.side === 'Over' ? val - p.line : p.line - val, price = p.mine ? p.mine.price : p.best.price;
    p.result_stat = val; p.status = m > 0 ? 'WIN' : m < 0 ? 'LOSS' : 'PUSH'; p.pnl = p.status === 'WIN' ? Number((dec(price) - 1).toFixed(4)) : p.status === 'LOSS' ? -1 : 0; graded++;
  }
  for (const p of open.filter((x) => !isNfl(x))) {
    const d8 = etDay(new Date(p.commence_time)).replace(/-/g, ''), nm = cn(p.player), w = nm.split(' '), alt = ini[`${d8}|${(w[0] || ' ')[0]}|${w[w.length - 1]}`];
    const st = stats[`${d8}|${nm}`] || (alt && alt.length === 1 ? stats[`${d8}|${alt[0]}`] : null), val = st ? st[MK[p.mk][1]] : null;   // Dec 18 fix: unique initial+last fallback
    if (val == null || !Number.isFinite(val)) { noResult(p, 'no box score (did not play?)'); continue; }
    const m = p.side === 'Over' ? val - p.line : p.line - val, price = p.mine ? p.mine.price : p.best.price;
    p.result_stat = val; p.status = m > 0 ? 'WIN' : m < 0 ? 'LOSS' : 'PUSH'; p.pnl = p.status === 'WIN' ? Number((dec(price) - 1).toFixed(4)) : p.status === 'LOSS' ? -1 : 0; graded++;
  }
  console.log(`fp grade: ${graded} graded of ${open.length} due`);
}
led.last_run = new Date().toISOString();
// Dec 13: tag every NBA projection pick with how far the projection sits from the line (%) and the line size, so the
// test can answer whether bigger gaps win more often, separately for small lines (0.5-2.5, mostly threes) and big ones (3.5+).
for (const p of led.picks) {
  if (!p.pick_id.startsWith('fp_') || p.proj == null || !p.line) continue;
  const g = (p.proj - p.line) / p.line; p.gap_pct = Number((p.side === 'Over' ? g : -g).toFixed(3));
  p.line_size = p.line >= 3 ? 'big' : 'small';
}
fs.writeFileSync('fp_ledger.json', JSON.stringify(led));
