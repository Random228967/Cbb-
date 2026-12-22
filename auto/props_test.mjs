// Live TEST (no bets, no alerts): NBA player props. Pinnacle has no NBA props, so the reference is the no-vig median of the other
// books at the exact same line (FanDuel leads US prop pricing, so its price is noted separately). Logs a price at DraftKings/FanDuel/Fanatics
// (and other US books, for comparison) that beats that median by 4%+. Graded from ESPN box scores. Writes props_ledger.json.
// MODE=scan | grade. Cost: 4 credits per game per scan (4 markets, <=10 books = 1 region).
import { ODDS_API_KEY, oddsOff } from './odds_switch.mjs';
import fs from 'node:fs';
const env = process.env, K = ODDS_API_KEY, MODE = env.MODE || 'scan';
if (oddsOff && MODE !== 'grade') { console.log('Odds API switched off (auto/notify.json odds_api): nothing fetched'); process.exit(0); }
const FILE = 'props_ledger.json';
const BOOKS = 'draftkings,fanduel,fanatics,betmgm,williamhill_us,betrivers,espnbet,novig,prophetx,betonlineag';
const MINE = ['draftkings', 'fanduel', 'fanatics'], US = ['draftkings', 'fanduel', 'fanatics', 'betmgm', 'williamhill_us', 'betrivers', 'espnbet'];
const MK = { player_points: 'PTS', player_rebounds: 'REB', player_assists: 'AST', player_threes: '3PT' };
// Dec 18: paused to fund prop closing lines + late re-check (paper test was 5-8, -18.6%). Set PROPS_DAY_CAP to resume.
const DAY_CAP = Number(env.PROPS_DAY_CAP || 0), FLOOR = Number(env.PROPS_FLOOR || 3000), EDGE = 0.04;
const imp = (o) => (o < 0 ? -o / (-o + 100) : 100 / (o + 100)), dec = (o) => (o > 0 ? 1 + o / 100 : 1 + 100 / -o);
const median = (a) => { const s = [...a].sort((x, y) => x - y), n = s.length; return n % 2 ? s[(n - 1) / 2] : (s[n / 2 - 1] + s[n / 2]) / 2; };
const pn = (x) => String(x || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z ]/g, '').replace(/\b(jr|sr|ii|iii|iv)\b/g, '').replace(/\s+/g, ' ').trim();
const etDay = (t = new Date()) => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York' }).format(t);
// Dec 18 fix: network/JSON errors no longer abort the run (credits already spent would go unrecorded and caps re-spent)
const safeFetch = async (u) => { try { const r = await fetch(u); const rem = r.headers.get('x-requests-remaining'); let j = null; try { j = await r.json(); } catch (e) { /* not JSON */ } return { ok: r.ok, status: r.status, j, rem: rem == null ? null : Number(rem), last: Number(r.headers.get('x-requests-last') || 0) }; } catch (e) { console.log('fetch failed', u.split('?')[0], String(e).slice(0, 80)); return { ok: false, status: 0, j: null, rem: null, last: 0 }; } };
const getJson = async (u) => { const r = await safeFetch(u); return r.ok ? r.j : null; };
const led = fs.existsSync(FILE) ? JSON.parse(fs.readFileSync(FILE, 'utf8')) : { schema: 'props_test_v1', note: 'TEST ONLY: NBA player props vs the other books. Never bets.', picks: [], credits: {} };
const have = new Set(led.picks.map((p) => p.pick_id));

if (MODE === 'scan') {
  const day = etDay(); led.credits[day] = led.credits[day] || 0; let left = null;
  const evR = await safeFetch(`https://api.the-odds-api.com/v4/sports/basketball_nba/events?apiKey=${K}`), ev = evR.j; if (evR.rem != null) left = evR.rem;   // Dec 18 fix: free call seeds the floor check
  const games = (Array.isArray(ev) ? ev : []).filter((g) => { const t = new Date(g.commence_time).getTime(); return t > Date.now() + 20 * 60e3 && t < Date.now() + 10 * 3600e3; });
  for (const g of games) {
    if (led.credits[day] + 4 > DAY_CAP || (left != null && left < FLOOR)) { console.log('props: budget stop'); break; }
    const r = await safeFetch(`https://api.the-odds-api.com/v4/sports/basketball_nba/events/${g.id}/odds?apiKey=${K}&bookmakers=${BOOKS}&markets=${Object.keys(MK).join(',')}&oddsFormat=american`);
    left = r.rem ?? 0; led.credits[day] += r.last;
    if (!r.ok || !r.j) continue;
    const j = r.j;
    for (const mkey of Object.keys(MK)) {
      const lines = {};   // player|point -> book -> {Over, Under}
      for (const B of j.bookmakers || []) {
        const m = (B.markets || []).find((x) => x.key === mkey); if (!m) continue;
        for (const o of m.outcomes || []) { if (o.point == null) continue; ((lines[`${o.description}|${o.point}`] ||= {})[B.key] ||= {})[o.name] = o.price; }
      }
      for (const [key, byBook] of Object.entries(lines)) {
        const full = Object.entries(byBook).filter(([, x]) => x.Over && x.Under);
        if (full.length < 4) continue;
        for (const side of ['Over', 'Under']) {
          for (const [bk, x] of full) {
            if (!US.includes(bk) || x[side] < -250 || x[side] > 250) continue;
            const others = full.filter(([b]) => b !== bk).map(([, y]) => imp(y[side]) / (imp(y.Over) + imp(y.Under)));
            if (others.length < 3) continue;
            const fair = median(others), ev2 = fair * dec(x[side]) - 1;
            if (ev2 < EDGE || ev2 > 0.25) continue;
            const fd = byBook.fanduel && bk !== 'fanduel' && byBook.fanduel.Over && byBook.fanduel.Under ? imp(byBook.fanduel[side]) / (imp(byBook.fanduel.Over) + imp(byBook.fanduel.Under)) * dec(x[side]) - 1 : null;
            const [player, point] = key.split('|');
            const id = `p_${g.id}_${mkey}_${pn(player).replace(/ /g, '_')}_${side}_${point}_${bk}`;
            if (have.has(id)) continue; have.add(id);
            led.picks.push({ pick_id: id, event_id: g.id, commence_time: g.commence_time, home: g.home_team, away: g.away_team, mk: mkey, player, side, line: Number(point), book: bk, mine: MINE.includes(bk),
              price: x[side], fair: Number(fair.toFixed(4)), ev: Number(ev2.toFixed(4)), fd_ev: fd == null ? null : Number(fd.toFixed(4)), n_books: full.length, logged_at: new Date().toISOString(), status: 'OPEN', pnl: 0 });
          }
        }
      }
    }
  }
  console.log(`props scan: ${led.picks.filter((p) => p.status === 'OPEN').length} open, credits today ${led.credits[day]}, left ${left}`);
}

if (MODE === 'grade') {
  const open = led.picks.filter((p) => p.status === 'OPEN' && new Date(p.commence_time).getTime() < Date.now() - 3.5 * 3600e3);
  const days = [...new Set(open.map((p) => etDay(new Date(p.commence_time)).replace(/-/g, '')))];
  const stats = {};   // player name -> {PTS, REB, AST, 3PT}, per ESPN event
  for (const d of days) {
    const sb = await getJson(`https://site.api.espn.com/apis/site/v2/sports/basketball/nba/scoreboard?dates=${d}`) || {};
    for (const e of sb.events || []) {
      if (!e.competitions?.[0]?.status?.type?.completed) continue;
      const s = await getJson(`https://site.api.espn.com/apis/site/v2/sports/basketball/nba/summary?event=${e.id}`) || {};
      for (const team of s.boxscore?.players || []) for (const grp of team.statistics || []) {
        const lab = grp.labels || grp.keys || [];
        for (const a of grp.athletes || []) {
          if (!a.stats || !a.stats.length) continue;
          const v = (k) => { const i = lab.indexOf(k); return i < 0 ? null : a.stats[i]; };
          const three = v('3PT'); stats[`${d}|${pn(a.athlete?.displayName)}`] = { PTS: Number(v('PTS')), REB: Number(v('REB')), AST: Number(v('AST')), '3PT': three ? Number(String(three).split('-')[0]) : null };
        }
      }
    }
  }
  let graded = 0;
  for (const p of open) {
    const st = stats[`${etDay(new Date(p.commence_time)).replace(/-/g, '')}|${pn(p.player)}`];
    const val = st ? st[MK[p.mk]] : null;
    if (val == null || !Number.isFinite(val)) { if (Date.now() - new Date(p.commence_time) > 48 * 3600e3) { p.status = 'VOID'; p.note = 'no box score (did not play?)'; } continue; }
    const m = p.side === 'Over' ? val - p.line : p.line - val;
    p.result_stat = val; p.status = m > 0 ? 'WIN' : m < 0 ? 'LOSS' : 'PUSH'; p.pnl = p.status === 'WIN' ? Number((dec(p.price) - 1).toFixed(4)) : p.status === 'LOSS' ? -1 : 0; graded++;
  }
  console.log(`props grade: ${graded} graded of ${open.length} due`);
}
led.last_run = new Date().toISOString();
fs.writeFileSync(FILE, JSON.stringify(led));
