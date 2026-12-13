// FantasyPros research tab (separate from the betting tabs; never alerts, never bets).
// MODE=scan : FantasyPros NBA daily projections + NBA/NFL news, today's NBA player props (Odds API), compares each projection with the
//             books' line, writes fp_today.json (what the tab shows) and logs the biggest gaps to fp_ledger.json as a TEST.
// MODE=grade: grades fp_ledger.json from ESPN box scores.
import fs from 'node:fs';
const env = process.env, MODE = env.MODE || 'scan', FPK = env.FANTASYPROS_API_KEY, OAK = env.ODDS_API_KEY;
const FP = 'https://api.fantasypros.com/public/v2/json', FH = { 'x-api-key': FPK, accept: 'application/json' };
const BOOKS = 'draftkings,fanduel,fanatics,betmgm,williamhill_us,betrivers,espnbet';
const MINE = ['draftkings', 'fanduel', 'fanatics'];
const BNAME = { draftkings: 'DraftKings', fanduel: 'FanDuel', fanatics: 'Fanatics', betmgm: 'BetMGM', williamhill_us: 'Caesars', betrivers: 'BetRivers', espnbet: 'ESPN Bet' };
// market -> [FantasyPros field, ESPN box label, variance factor (stat variance ~ k x mean)]
const MK = { player_points: ['points', 'PTS', 2.2], player_rebounds: ['rebounds', 'REB', 1.3], player_assists: ['assists', 'AST', 1.4], player_threes: ['three_points_made', '3PT', 1.3] };
const LOG_EDGE = 0.10, LOG_GAP = 0.20, LOG_MIN = 20, LOG_PER_DAY = 15, DAY_CAP = Number(env.FP_DAY_CAP || 120), FLOOR = 3000;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const dec = (o) => (o > 0 ? 1 + o / 100 : 1 + 100 / -o), imp = (o) => (o < 0 ? -o / (-o + 100) : 100 / (o + 100));
const median = (a) => { const s = [...a].sort((x, y) => x - y), n = s.length; return n % 2 ? s[(n - 1) / 2] : (s[n / 2 - 1] + s[n / 2]) / 2; };
const Phi = (z) => { const t = 1 / (1 + 0.2316419 * Math.abs(z)), d = 0.3989423 * Math.exp(-z * z / 2); const p = d * t * (0.3193815 + t * (-0.3565638 + t * (1.781478 + t * (-1.821256 + t * 1.330274)))); return z > 0 ? 1 - p : p; };
const pn = (x) => String(x || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z ]/g, '').replace(/\b(jr|sr|ii|iii|iv)\b/g, '').replace(/\s+/g, ' ').trim();
const etDay = (t = new Date()) => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York' }).format(t);
const read = (f, d) => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch (e) { return d; } };
const led = read('fp_ledger.json', { schema: 'fp_test_v1', note: 'TEST ONLY: FantasyPros projection vs the books\' prop line. Never bets.', picks: [], credits: {} });
const fpGet = async (path) => { for (let a = 0; a < 3; a++) { const r = await fetch(FP + path, { headers: FH }); if (r.status === 429) { await sleep(4000); continue; } return r.ok ? r.json() : null; } return null; };
const probOver = (mu, line, k) => {   // stat > line (half-point) / >= line+1 (whole number; push at line)
  const sd = Math.sqrt(k * Math.max(mu, 0.3) + (0.15 * mu) ** 2);
  return Number.isInteger(line) ? { over: 1 - Phi((line + 0.5 - mu) / sd), under: Phi((line - 0.5 - mu) / sd) } : { over: 1 - Phi((line - mu) / sd), under: Phi((line - mu) / sd) };
};

if (MODE === 'scan') {
  const day = etDay(); led.credits[day] = led.credits[day] || 0;
  const proj = await fpGet(`/nba/${new Date().getFullYear() - (new Date().getMonth() >= 8 ? 0 : 1)}/projections?type=daily`); await sleep(1500);
  const nbaNews = await fpGet('/nba/news?limit=40'); await sleep(1500);
  const nflNews = await fpGet('/nfl/news?limit=30');
  const P = new Map();
  for (const p of (proj && proj.player) || []) P.set(pn(p.name), p);
  // NBA props, games in the next 10 hours
  const rows = []; let left = null;
  if (OAK) {
    const ev = await (await fetch(`https://api.the-odds-api.com/v4/sports/basketball_nba/events?apiKey=${OAK}`)).json();
    const games = (Array.isArray(ev) ? ev : []).filter((g) => { const t = new Date(g.commence_time).getTime(); return t > Date.now() + 15 * 60e3 && t < Date.now() + 10 * 3600e3; });
    for (const g of games) {
      if (led.credits[day] + 4 > DAY_CAP || (left != null && left < FLOOR)) { console.log('fp: props budget stop'); break; }
      const r = await fetch(`https://api.the-odds-api.com/v4/sports/basketball_nba/events/${g.id}/odds?apiKey=${OAK}&bookmakers=${BOOKS}&markets=${Object.keys(MK).join(',')}&oddsFormat=american`);
      left = Number(r.headers.get('x-requests-remaining')); led.credits[day] += Number(r.headers.get('x-requests-last') || 0);
      if (!r.ok) continue;
      const j = await r.json();
      for (const [mkey, [field, , k]] of Object.entries(MK)) {
        const by = {};   // player -> line -> book -> {Over, Under}
        for (const B of j.bookmakers || []) {
          const m = (B.markets || []).find((x) => x.key === mkey); if (!m) continue;
          for (const o of m.outcomes || []) if (o.point != null) ((((by[o.description] ||= {})[o.point]) ||= {})[B.key] ||= {})[o.name] = o.price;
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
            rows.push({ game: `${g.away_team} @ ${g.home_team}`, commence_time: g.commence_time, event_id: g.id, player, team: fp.team_id, mk: mkey, stat: field, line: L, side, proj: Number(mu.toFixed(1)), minutes: Number(mins.toFixed(1)),
              gap: Number(gap.toFixed(3)), p_model: Number(p.toFixed(3)), p_market: mkt == null ? null : Number((side === 'Over' ? mkt : 1 - mkt).toFixed(3)),
              best: { book: bk, name: BNAME[bk], price: x[side] }, mine: mine ? { book: mine[0], name: BNAME[mine[0]], price: mine[1][side], edge: Number((p * dec(mine[1][side]) - 1).toFixed(3)) } : null,
              edge: Number(edge.toFixed(3)), n_books: Object.keys(books).length });
          }
        }
      }
    }
  }
  rows.sort((a, b) => b.edge - a.edge);
  // log the strongest gaps as a test (once per player/stat/side/day)
  const have = new Set(led.picks.map((p) => p.pick_id));
  let today = led.picks.filter((p) => p.pick_id.startsWith(`fp_${day}_`)).length;
  for (const r of [...rows].sort((a, b) => b.gap - a.gap)) {
    if (today >= LOG_PER_DAY) break;
    if (r.edge < LOG_EDGE || r.gap < LOG_GAP || r.minutes < LOG_MIN || r.n_books < 4) continue;
    const id = `fp_${day}_${pn(r.player).replace(/ /g, '_')}_${r.mk}_${r.side}`;
    if (have.has(id)) continue; have.add(id);
    led.picks.push({ pick_id: id, ...r, logged_at: new Date().toISOString(), status: 'OPEN', pnl: 0 }); today++;
  }
  const injury = (n) => /injur|out |ruled out|questionable|doubtful|sidelined|day-to-day|will not play|won't play|status/i.test(n.title + ' ' + (n.desc || '')) || (n.categories || []).some((c) => /injur/i.test(c));
  const news = (src, sport) => ((src && src.items) || []).map((n) => ({ sport, created: n.created, team: n.team_id, title: n.title, desc: n.desc, impact: n.impact, injury: injury(n), link: n.link }));
  const out = { generated_at: new Date().toISOString(), proj_updated: proj && proj.last_updated_ts ? new Date(proj.last_updated_ts * 1000).toISOString() : null, proj_count: proj ? proj.count : 0,
    rows: rows.slice(0, 60), rows_total: rows.length, news: [...news(nbaNews, 'NBA'), ...news(nflNews, 'NFL')].sort((a, b) => String(b.created).localeCompare(String(a.created))).slice(0, 60) };
  fs.writeFileSync('fp_today.json', JSON.stringify(out));
  console.log(`fp scan: ${P.size} projections, ${rows.length} prop comparisons, ${led.picks.filter((p) => p.status === 'OPEN').length} open test picks, credits today ${led.credits[day]}, left ${left}`);
}

if (MODE === 'grade') {
  const open = led.picks.filter((p) => p.status === 'OPEN' && new Date(p.commence_time).getTime() < Date.now() - 3.5 * 3600e3);
  const days = [...new Set(open.map((p) => etDay(new Date(p.commence_time)).replace(/-/g, '')))];
  const stats = {};
  for (const d of days) {
    const sb = await (await fetch(`https://site.api.espn.com/apis/site/v2/sports/basketball/nba/scoreboard?dates=${d}`)).json();
    for (const e of sb.events || []) {
      if (!e.competitions?.[0]?.status?.type?.completed) continue;
      const s = await (await fetch(`https://site.api.espn.com/apis/site/v2/sports/basketball/nba/summary?event=${e.id}`)).json();
      for (const team of s.boxscore?.players || []) for (const grp of team.statistics || []) {
        const lab = grp.labels || [];
        for (const a of grp.athletes || []) {
          if (!a.stats || !a.stats.length) continue;
          const v = (k) => { const i = lab.indexOf(k); return i < 0 ? null : a.stats[i]; };
          stats[`${d}|${pn(a.athlete?.displayName)}`] = { PTS: Number(v('PTS')), REB: Number(v('REB')), AST: Number(v('AST')), '3PT': v('3PT') ? Number(String(v('3PT')).split('-')[0]) : null };
        }
      }
    }
  }
  let graded = 0;
  for (const p of open) {
    const st = stats[`${etDay(new Date(p.commence_time)).replace(/-/g, '')}|${pn(p.player)}`], val = st ? st[MK[p.mk][1]] : null;
    if (val == null || !Number.isFinite(val)) { if (Date.now() - new Date(p.commence_time) > 48 * 3600e3) { p.status = 'VOID'; p.note = 'no box score (did not play?)'; } continue; }
    const m = p.side === 'Over' ? val - p.line : p.line - val, price = p.mine ? p.mine.price : p.best.price;
    p.result_stat = val; p.status = m > 0 ? 'WIN' : m < 0 ? 'LOSS' : 'PUSH'; p.pnl = p.status === 'WIN' ? Number((dec(price) - 1).toFixed(4)) : p.status === 'LOSS' ? -1 : 0; graded++;
  }
  console.log(`fp grade: ${graded} graded of ${open.length} due`);
}
led.last_run = new Date().toISOString();
fs.writeFileSync('fp_ledger.json', JSON.stringify(led));
