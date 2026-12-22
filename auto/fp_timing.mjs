// Dec 16 paper test: WHEN is the best time to take NBA props? Never bets. For the day's 2 earliest NBA games it snapshots the props at
// several times (MODE=snap) and keeps every prop that would have passed the FantasyPros bet-button cut at that moment
// (line>=3, edge>=10%, projection gap>=20%, 20+ min, 4+ books, priced at DK/FD/Fanatics). MODE=grade then settles each snapshot row from
// ESPN box scores, so we can compare win rate / units / closing-line movement by snapshot time. Cap: TIMING_DAY_CAP credits a day.
import { ODDS_API_KEY, oddsOff } from './odds_switch.mjs';
import fs from 'node:fs';
const env = process.env, MODE = env.MODE || 'snap', OAK = ODDS_API_KEY, FPK = env.FANTASYPROS_API_KEY;
if (oddsOff && MODE !== 'grade') { console.log('Odds API switched off (auto/notify.json odds_api): nothing fetched'); process.exit(0); }
const BOOKS = 'draftkings,fanduel,fanatics,betmgm,williamhill_us,betrivers,espnbet', MINE = ['draftkings', 'fanduel', 'fanatics'];
const MK = { player_points: ['points', 'PTS', 2.2], player_rebounds: ['rebounds', 'REB', 1.3], player_assists: ['assists', 'AST', 1.4], player_threes: ['three_points_made', '3PT', 1.3] };
const DAY_CAP = Number(env.TIMING_DAY_CAP ?? 0)   /* Dec 22: 32 -> 0, credit budget */, GAMES = 2, FLOOR = 3000;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const dec = (o) => (o > 0 ? 1 + o / 100 : 1 + 100 / -o), imp = (o) => (o < 0 ? -o / (-o + 100) : 100 / (o + 100));
const median = (a) => { const s = [...a].sort((x, y) => x - y), n = s.length; return n % 2 ? s[(n - 1) / 2] : (s[n / 2 - 1] + s[n / 2]) / 2; };
const Phi = (z) => { const t = 1 / (1 + 0.2316419 * Math.abs(z)), d = 0.3989423 * Math.exp(-z * z / 2); const p = d * t * (0.3193815 + t * (-0.3565638 + t * (1.781478 + t * (-1.821256 + t * 1.330274)))); return z > 0 ? 1 - p : p; };
const pn = (x) => String(x || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z ]/g, '').replace(/\b(jr|sr|ii|iii|iv)\b/g, '').replace(/\s+/g, ' ').trim();
const etDay = (t = new Date()) => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York' }).format(t);
const etHM = () => new Intl.DateTimeFormat('en-GB', { timeZone: 'America/New_York', hour: '2-digit', minute: '2-digit' }).format(new Date());
const read = (f, d) => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch (e) { return d; } };
// Dec 18 fix: network/JSON errors no longer abort the run (credits already spent would go unrecorded and caps re-spent)
const safeFetch = async (u) => { try { const r = await fetch(u); const rem = r.headers.get('x-requests-remaining'); let j = null; try { j = await r.json(); } catch (e) { /* not JSON */ } return { ok: r.ok, status: r.status, j, rem: rem == null ? null : Number(rem), last: Number(r.headers.get('x-requests-last') || 0) }; } catch (e) { console.log('fetch failed', u.split('?')[0], String(e).slice(0, 80)); return { ok: false, status: 0, j: null, rem: null, last: 0 }; } };
const getJson = async (u) => { const r = await safeFetch(u); return r.ok ? r.j : null; };
const T = read('fp_timing.json', { note: 'Paper test only: best time of day to take NBA props. Never bets.', credits: {}, games: {}, rows: [] });
const probOver = (mu, line, k) => { const sd = Math.sqrt(k * Math.max(mu, 0.3) + (0.15 * mu) ** 2); return Number.isInteger(line) ? { over: 1 - Phi((line + 0.5 - mu) / sd), under: Phi((line - 0.5 - mu) / sd) } : { over: 1 - Phi((line - mu) / sd), under: Phi((line - mu) / sd) }; };
const day = etDay(); T.credits[day] ||= 0;
if (MODE === 'snap') {
  let proj = null; try { const pr = await fetch(`https://api.fantasypros.com/public/v2/json/nba/${new Date().getFullYear() - (new Date().getMonth() >= 8 ? 0 : 1)}/projections?type=daily`, { headers: { 'x-api-key': FPK } }); proj = pr.ok ? await pr.json() : null; } catch (e) { proj = null; }   // Dec 18 fix: safe
  proj = proj || {};
  const P = new Map(); for (const p of proj.player || []) P.set(pn(p.name), p);
  const evR = await safeFetch(`https://api.the-odds-api.com/v4/sports/basketball_nba/events?apiKey=${OAK}`), ev = evR.j;
  const today = (Array.isArray(ev) ? ev : []).filter((g) => etDay(new Date(g.commence_time)) === day).sort((a, b) => a.commence_time.localeCompare(b.commence_time));
  const chosen = (T.games[day] ||= today.slice(0, GAMES).map((g) => g.id));   // the same 2 games all day
  const label = etHM(); let left = evR.rem, n = 0;   // Dec 18 fix: seeded from the free events call
  if ((proj.player || []).length < 50) { console.log('timing: projections missing; no snapshot this run'); today.length = 0; }
  for (const g of today.filter((x) => chosen.includes(x.id))) {
    if (new Date(g.commence_time).getTime() < Date.now() + 10 * 60e3) continue;   // started or about to
    if (T.credits[day] + 4 > DAY_CAP || (left != null && left < FLOOR)) { console.log('timing: budget stop'); break; }
    const r = await safeFetch(`https://api.the-odds-api.com/v4/sports/basketball_nba/events/${g.id}/odds?apiKey=${OAK}&bookmakers=${BOOKS}&markets=${Object.keys(MK).join(',')}&oddsFormat=american`);
    left = r.rem ?? 0; T.credits[day] += r.last; if (!r.ok || !r.j) continue;
    const j = r.j;
    for (const [mkey, [field, , k]] of Object.entries(MK)) {
      const by = {};
      for (const B of j.bookmakers || []) { const m = (B.markets || []).find((x) => x.key === mkey); if (!m) continue; for (const o of m.outcomes || []) if (o.point != null) ((((by[o.description] ||= {})[o.point]) ||= {})[B.key] ||= {})[o.name] = o.price; }
      for (const [player, lines] of Object.entries(by)) {
        const fp = P.get(pn(player)); if (!fp) continue; const mu = Number(fp[field]), mins = Number(fp.minutes); if (!Number.isFinite(mu) || !(mins >= 20)) continue;
        const [line, books] = Object.entries(lines).sort((a, b) => Object.keys(b[1]).length - Object.keys(a[1]).length)[0]; const L = Number(line); if (L < 3 || Object.keys(books).length < 4) continue;
        const pr = probOver(mu, L, k), full = Object.entries(books).filter(([, x]) => x.Over && x.Under), mkt = full.length ? median(full.map(([, x]) => imp(x.Over) / (imp(x.Over) + imp(x.Under)))) : null;
        for (const side of ['Over', 'Under']) {
          const mine = Object.entries(books).filter(([b, x]) => MINE.includes(b) && x[side] && x[side] >= -250 && x[side] <= 250).sort((a, b) => b[1][side] - a[1][side])[0]; if (!mine) continue;
          const p = side === 'Over' ? pr.over : pr.under, edge = p * dec(mine[1][side]) - 1, gap = (mu - L) / L * (side === 'Over' ? 1 : -1);
          const pm = mkt == null ? null : side === 'Over' ? mkt : 1 - mkt;   // market fair prob at this time (for closing-line comparison)
          if (edge >= 0.10 && gap >= 0.20) { T.rows.push({ day, snap: label, event_id: g.id, game: `${g.away_team} @ ${g.home_team}`, commence_time: g.commence_time, player, mk: mkey, side, line: L, book: mine[0], price: mine[1][side], edge: Number(edge.toFixed(3)), gap: Number(gap.toFixed(3)), p_market: pm == null ? null : Number(pm.toFixed(3)), status: 'OPEN', pnl: 0 }); n++; }
        }
      }
    }
    await sleep(1200);
  }
  console.log(`timing snap ${label} ET: ${n} qualifying rows, credits today ${T.credits[day]}`);
}
if (MODE === 'grade') {
  const open = T.rows.filter((r) => r.status === 'OPEN' && new Date(r.commence_time).getTime() < Date.now() - 3.5 * 3600e3), stats = {};
  for (const d of [...new Set(open.map((r) => etDay(new Date(r.commence_time)).replace(/-/g, '')))]) {
    const sb = await getJson(`https://site.api.espn.com/apis/site/v2/sports/basketball/nba/scoreboard?dates=${d}`) || {};
    for (const e of sb.events || []) { if (!e.competitions?.[0]?.status?.type?.completed) continue; const s = await getJson(`https://site.api.espn.com/apis/site/v2/sports/basketball/nba/summary?event=${e.id}`) || {};
      for (const team of s.boxscore?.players || []) for (const grp of team.statistics || []) { const lab = grp.labels || []; for (const a of grp.athletes || []) { if (!a.stats?.length) continue; const v = (k) => { const i = lab.indexOf(k); return i < 0 ? null : a.stats[i]; };
        stats[`${d}|${pn(a.athlete?.displayName)}`] = { PTS: Number(v('PTS')), REB: Number(v('REB')), AST: Number(v('AST')), '3PT': v('3PT') ? Number(String(v('3PT')).split('-')[0]) : null }; } } }
  }
  let g = 0;
  for (const r of open) { const st = stats[`${etDay(new Date(r.commence_time)).replace(/-/g, '')}|${pn(r.player)}`], val = st ? st[MK[r.mk][1]] : null;
    if (val == null || !Number.isFinite(val)) { if (Date.now() - new Date(r.commence_time) > 48 * 3600e3) { r.status = 'VOID'; } continue; }
    const m = r.side === 'Over' ? val - r.line : r.line - val; r.result_stat = val; r.status = m > 0 ? 'WIN' : m < 0 ? 'LOSS' : 'PUSH'; r.pnl = r.status === 'WIN' ? Number((dec(r.price) - 1).toFixed(4)) : r.status === 'LOSS' ? -1 : 0; g++; }
  console.log(`timing grade: ${g} graded of ${open.length}`);
}
T.last_run = new Date().toISOString(); fs.writeFileSync('fp_timing.json', JSON.stringify(T));
// summary by snapshot time
const by = {}; for (const r of T.rows) { const b = (by[r.snap] ||= { n: 0, w: 0, l: 0, u: 0 }); b.n++; if (r.status === 'WIN') { b.w++; b.u += r.pnl; } else if (r.status === 'LOSS') { b.l++; b.u -= 1; } }
console.log('by snapshot time:', JSON.stringify(by));
