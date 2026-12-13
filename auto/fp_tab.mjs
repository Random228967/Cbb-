// FantasyPros research tab (separate from the betting tabs; never alerts, never bets).
// MODE=scan : FantasyPros NBA daily projections + NBA/NFL news, today's NBA player props (Odds API), compares each projection with the
//             books' line, writes fp_today.json (what the tab shows) and logs the biggest gaps to fp_ledger.json as a TEST.
//             NFL (added Dec 13): projections from only the 10 most accurate analysts (FantasyPros weekly accuracy) next to the
//             books' yardage/receptions lines, with the all-analyst projection logged beside it so the two can be compared.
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
// NFL market -> [FantasyPros stat key(s), ESPN box group, ESPN label, sd(mu)]
const NFL_MK = {
  player_pass_yds: [['pass_yds'], 'passing', 'YDS', (m) => 0.22 * m + 15],
  player_rush_yds: [['rush_yds'], 'rushing', 'YDS', (m) => 0.45 * m + 12],
  player_reception_yds: [['rec_yds'], 'receiving', 'YDS', (m) => 0.55 * m + 10],
  player_receptions: [['rec_rec', 'rec', 'receptions'], 'receiving', 'REC', (m) => Math.sqrt(1.2 * Math.max(m, 0.3)) + 0.2],
};
const NFL_TOP = 10, NFL_GAP = { player_receptions: 0.15 }, NFL_GAP_DEF = 0.12, NFL_PER_DAY = 20, NFL_DAY_CAP = Number(env.FP_NFL_DAY_CAP || 80);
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
            rows.push({ sport: 'NBA', game: `${g.away_team} @ ${g.home_team}`, commence_time: g.commence_time, event_id: g.id, player, team: fp.team_id, mk: mkey, stat: field, line: L, side, proj: Number(mu.toFixed(1)), minutes: Number(mins.toFixed(1)),
              gap: Number(gap.toFixed(3)), p_model: Number(p.toFixed(3)), p_market: mkt == null ? null : Number((side === 'Over' ? mkt : 1 - mkt).toFixed(3)),
              best: { book: bk, name: BNAME[bk], price: x[side] }, mine: mine ? { book: mine[0], name: BNAME[mine[0]], price: mine[1][side], edge: Number((p * dec(mine[1][side]) - 1).toFixed(3)) } : null,
              edge: Number(edge.toFixed(3)), n_books: Object.keys(books).length });
          }
        }
      }
    }
  }
  rows.sort((a, b) => b.edge - a.edge);
  // ---- NFL: most accurate analysts vs the props (games in the next 6 hours) ----
  const nflRows = []; let nflInfo = null;
  led.credits_nfl = led.credits_nfl || {}; led.credits_nfl[day] = led.credits_nfl[day] || 0;
  const nflEv = OAK ? await (await fetch(`https://api.the-odds-api.com/v4/sports/americanfootball_nfl/events?apiKey=${OAK}`)).json().catch(() => []) : [];
  const nflGames = (Array.isArray(nflEv) ? nflEv : []).filter((g) => { const t = new Date(g.commence_time).getTime(); return t > Date.now() + 15 * 60e3 && t < Date.now() + 6 * 3600e3; });
  if (nflGames.length) {
    const yr = new Date().getFullYear() - (new Date().getMonth() >= 6 ? 0 : 1);
    await sleep(2000); const ex = await fpGet(`/nfl/${yr}/rankings/experts?type=weekly`);
    const acc = (e) => (e.accuracy_weekly && e.accuracy_weekly.ALL) || (e.accuracy_weekly_last_season && e.accuracy_weekly_last_season.ALL) || null;
    const top = ((ex && ex.experts) || []).filter(acc).sort((a, b) => acc(a) - acc(b)).slice(0, NFL_TOP);
    const week = ex && ex.week;
    if (top.length && week) {
      const ids = top.map((e) => e.expert_id).join(':');
      const PT = new Map(), PA = new Map();
      for (const pos of ['QB', 'RB', 'WR', 'TE']) {
        await sleep(2000); const a = await fpGet(`/nfl/${yr}/projections?position=${pos}&week=${week}`);
        await sleep(2000); const t = await fpGet(`/nfl/${yr}/projections?position=${pos}&week=${week}&filters=${ids}`);
        for (const p of (a && a.players) || []) PA.set(pn(p.name), p);
        for (const p of (t && t.players) || []) PT.set(pn(p.name), p);
        if (pos === 'WR' && t && t.players && t.players[0]) console.log('NFL WR stat keys:', Object.keys(t.players[0].stats || {}).join(','));
      }
      nflInfo = { week: Number(week), analysts: top.map((e) => ({ name: e.name, source: e.source, rank: acc(e) })), proj_top: PT.size, proj_all: PA.size };
      const stat = (p, keys) => { if (!p || !p.stats) return null; for (const k of keys) if (p.stats[k] != null && Number.isFinite(Number(p.stats[k]))) return Number(p.stats[k]); return null; };
      for (const g of nflGames) {
        if (led.credits_nfl[day] + 4 > NFL_DAY_CAP || (left != null && left < FLOOR)) { console.log('fp: NFL props budget stop'); break; }
        const r = await fetch(`https://api.the-odds-api.com/v4/sports/americanfootball_nfl/events/${g.id}/odds?apiKey=${OAK}&bookmakers=${BOOKS}&markets=${Object.keys(NFL_MK).join(',')}&oddsFormat=american`);
        left = Number(r.headers.get('x-requests-remaining')); led.credits_nfl[day] += Number(r.headers.get('x-requests-last') || 0);
        if (!r.ok) continue;
        const j = await r.json();
        for (const [mkey, [keys, , , sdf]] of Object.entries(NFL_MK)) {
          const by = {};
          for (const B of j.bookmakers || []) {
            const m = (B.markets || []).find((x) => x.key === mkey); if (!m) continue;
            for (const o of m.outcomes || []) if (o.point != null) ((((by[o.description] ||= {})[o.point]) ||= {})[B.key] ||= {})[o.name] = o.price;
          }
          for (const [player, lines] of Object.entries(by)) {
            const muT = stat(PT.get(pn(player)), keys), muA = stat(PA.get(pn(player)), keys);
            if (muT == null || muA == null || !(muT > 0) || !(muA > 0)) continue;
            const [line, books] = Object.entries(lines).sort((a, b) => Object.keys(b[1]).length - Object.keys(a[1]).length)[0];
            const L = Number(line); if (!(L >= (mkey === 'player_receptions' ? 1.5 : 9.5))) continue;
            const sd = sdf(muT), pOver = 1 - Phi((L - muT) / sd);
            const full = Object.entries(books).filter(([, x]) => x.Over && x.Under);
            const mkt = full.length ? median(full.map(([, x]) => imp(x.Over) / (imp(x.Over) + imp(x.Under)))) : null;
            for (const side of ['Over', 'Under']) {
              const offers = Object.entries(books).filter(([, x]) => x[side] && x[side] >= -250 && x[side] <= 250).sort((a, b) => b[1][side] - a[1][side]);
              if (!offers.length) continue;
              const [bk, x] = offers[0], mine = offers.find(([b]) => MINE.includes(b)), sg = side === 'Over' ? 1 : -1;
              const p = side === 'Over' ? pOver : 1 - pOver;
              nflRows.push({ sport: 'NFL', game: `${g.away_team} @ ${g.home_team}`, commence_time: g.commence_time, event_id: g.id, player, team: (PT.get(pn(player)) || {}).team_id, pos: (PT.get(pn(player)) || {}).position_id,
                mk: mkey, line: L, side, proj: Number(muT.toFixed(1)), proj_all: Number(muA.toFixed(1)),
                gap: Number(((muT - L) / L * sg).toFixed(3)), gap_all: Number(((muA - L) / L * sg).toFixed(3)), p_model: Number(p.toFixed(3)),
                p_market: mkt == null ? null : Number((side === 'Over' ? mkt : 1 - mkt).toFixed(3)),
                best: { book: bk, name: BNAME[bk], price: x[side] }, mine: mine ? { book: mine[0], name: BNAME[mine[0]], price: mine[1][side] } : null,
                edge: Number((p * dec(x[side]) - 1).toFixed(3)), n_books: Object.keys(books).length });
            }
          }
        }
      }
    }
  }
  nflRows.sort((a, b) => Math.max(b.gap, b.gap_all) - Math.max(a.gap, a.gap_all));
  {   // log the biggest gaps: chosen by the top analysts OR by all analysts, so the two groups can be compared later
    const have = new Set(led.picks.map((p) => p.pick_id));
    let n = led.picks.filter((p) => p.pick_id.startsWith(`fpn_${day}_`)).length;
    for (const r of nflRows) {
      if (n >= NFL_PER_DAY) break;
      const T = NFL_GAP[r.mk] || NFL_GAP_DEF, selTop = r.gap >= T, selAll = r.gap_all >= T;
      if ((!selTop && !selAll) || r.n_books < 4) continue;
      const id = `fpn_${day}_${pn(r.player).replace(/ /g, '_')}_${r.mk}_${r.side}`;
      if (have.has(id)) continue; have.add(id);
      led.picks.push({ pick_id: id, ...r, sel_top: selTop, sel_all: selAll, logged_at: new Date().toISOString(), status: 'OPEN', pnl: 0 }); n++;
    }
  }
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
    rows: rows.slice(0, 60), rows_total: rows.length, nfl: nflInfo || read('fp_today.json', {}).nfl || null, nfl_rows: nflRows.slice(0, 80), news: [...news(nbaNews, 'NBA'), ...news(nflNews, 'NFL')].sort((a, b) => String(b.created).localeCompare(String(a.created))).slice(0, 60) };
  fs.writeFileSync('fp_today.json', JSON.stringify(out));
  console.log(`fp scan: ${P.size} projections, ${rows.length} prop comparisons, NFL ${nflGames.length} games / ${nflRows.length} comparisons (week ${nflInfo && nflInfo.week}, top-analyst proj ${nflInfo && nflInfo.proj_top}), ${led.picks.filter((p) => p.status === 'OPEN').length} open test picks, credits today ${led.credits[day]}+${led.credits_nfl[day]}, left ${left}`);
}

if (MODE === 'grade') {
  const open = led.picks.filter((p) => p.status === 'OPEN' && new Date(p.commence_time).getTime() < Date.now() - 3.5 * 3600e3);
  const isNfl = (p) => p.sport === 'NFL';
  const days = [...new Set(open.filter((p) => !isNfl(p)).map((p) => etDay(new Date(p.commence_time)).replace(/-/g, '')))];
  const nflDays = [...new Set(open.filter(isNfl).map((p) => etDay(new Date(p.commence_time)).replace(/-/g, '')))];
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
  const nfl = {};   // day|player -> { passing:{YDS}, rushing:{YDS}, receiving:{REC,YDS} }  (player in the box but not in a group = 0)
  for (const d of nflDays) {
    const sb = await (await fetch(`https://site.api.espn.com/apis/site/v2/sports/football/nfl/scoreboard?dates=${d}`)).json();
    for (const e of sb.events || []) {
      if (!e.competitions?.[0]?.status?.type?.completed) continue;
      const s = await (await fetch(`https://site.api.espn.com/apis/site/v2/sports/football/nfl/summary?event=${e.id}`)).json();
      for (const team of s.boxscore?.players || []) for (const grp of team.statistics || []) {
        const lab = grp.labels || [];
        for (const a of grp.athletes || []) {
          const k = `${d}|${pn(a.athlete?.displayName)}`, o = (nfl[k] ||= {});
          const row = {}; lab.forEach((l, i) => { row[l] = Number(String(a.stats?.[i] ?? '').replace(/,/g, '')); });
          o[grp.name] = row;
        }
      }
    }
  }
  let graded = 0;
  for (const p of open.filter(isNfl)) {
    const st = nfl[`${etDay(new Date(p.commence_time)).replace(/-/g, '')}|${pn(p.player)}`];
    if (!st) { if (Date.now() - new Date(p.commence_time) > 48 * 3600e3) { p.status = 'VOID'; p.note = 'not in the box score (did not play?)'; } continue; }
    const [, grp, lab] = NFL_MK[p.mk], val = st[grp] ? st[grp][lab] : 0;
    if (!Number.isFinite(val)) continue;
    const m = p.side === 'Over' ? val - p.line : p.line - val, price = p.mine ? p.mine.price : p.best.price;
    p.result_stat = val; p.status = m > 0 ? 'WIN' : m < 0 ? 'LOSS' : 'PUSH'; p.pnl = p.status === 'WIN' ? Number((dec(price) - 1).toFixed(4)) : p.status === 'LOSS' ? -1 : 0; graded++;
  }
  for (const p of open.filter((x) => !isNfl(x))) {
    const st = stats[`${etDay(new Date(p.commence_time)).replace(/-/g, '')}|${pn(p.player)}`], val = st ? st[MK[p.mk][1]] : null;
    if (val == null || !Number.isFinite(val)) { if (Date.now() - new Date(p.commence_time) > 48 * 3600e3) { p.status = 'VOID'; p.note = 'no box score (did not play?)'; } continue; }
    const m = p.side === 'Over' ? val - p.line : p.line - val, price = p.mine ? p.mine.price : p.best.price;
    p.result_stat = val; p.status = m > 0 ? 'WIN' : m < 0 ? 'LOSS' : 'PUSH'; p.pnl = p.status === 'WIN' ? Number((dec(price) - 1).toFixed(4)) : p.status === 'LOSS' ? -1 : 0; graded++;
  }
  console.log(`fp grade: ${graded} graded of ${open.length} due`);
}
led.last_run = new Date().toISOString();
fs.writeFileSync('fp_ledger.json', JSON.stringify(led));
