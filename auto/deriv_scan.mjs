// Live TEST (no bets, no alerts): first-half lines and team totals vs Pinnacle and the other books.
// Idea: when Pinnacle moves a full-game line on news, US books are often slower to move the derived markets (1st half, team totals).
// MODE=scan: Odds API event odds for NBA games and the next college basketball games (3 credits per game), logs any price at
//            DraftKings/FanDuel/Fanatics (and the other US books, for comparison) that beats Pinnacle's no-vig price.
// MODE=grade: grades open picks from ESPN box scores (1st-half and final scores). Writes deriv_ledger.json in the repo (main).
import fs from 'node:fs';
const env = process.env, K = env.ODDS_API_KEY, MODE = env.MODE || 'scan';
const FILE = 'deriv_ledger.json';
const BOOKS = 'pinnacle,draftkings,fanduel,fanatics,betmgm,williamhill_us,betrivers,espnbet,betonlineag,lowvig';
const MINE = ['draftkings', 'fanduel', 'fanatics'];
const US = ['draftkings', 'fanduel', 'fanatics', 'betmgm', 'williamhill_us', 'betrivers', 'espnbet'];
const MARKETS = 'spreads_h1,totals_h1,team_totals';
const DAY_CAP = Number(env.DERIV_DAY_CAP || 260), FLOOR = Number(env.DERIV_FLOOR || 3000), NCAAB_MAX = Number(env.NCAAB_MAX || 10);
const imp = (o) => (o < 0 ? -o / (-o + 100) : 100 / (o + 100)), dec = (o) => (o > 0 ? 1 + o / 100 : 1 + 100 / -o);
const median = (a) => { const s = [...a].sort((x, y) => x - y), n = s.length; return n % 2 ? s[(n - 1) / 2] : (s[n / 2 - 1] + s[n / 2]) / 2; };
const etDay = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York' }).format(new Date());
const norm = (x) => String(x || '').toLowerCase().replace(/\(.*?\)/g, ' ').replace(/['’.]/g, '').replace(/&/g, ' and ').replace(/[^a-z0-9 ]/g, ' ')
  .replace(/\b(saint|state|st)\b/g, 'st').replace(/\s+/g, ' ').trim();
const hit = (a, b) => { const x = norm(a), y = norm(b); return x.length >= 3 && y.length >= 3 && (x === y || x.startsWith(y + ' ') || y.startsWith(x + ' ')); };
const led = fs.existsSync(FILE) ? JSON.parse(fs.readFileSync(FILE, 'utf8')) : { schema: 'deriv_test_v1', note: 'TEST ONLY: first-half and team-total prices vs Pinnacle. Never bets.', picks: [], credits: {} };
const have = new Set(led.picks.map((p) => p.pick_id));

if (MODE === 'scan') {
  const day = etDay(); led.credits[day] = led.credits[day] || 0;
  let left = null;
  for (const [sport, lg] of [['basketball_nba', 'NBA'], ['basketball_ncaab', 'NCAAB']]) {
    const ev = await (await fetch(`https://api.the-odds-api.com/v4/sports/${sport}/events?apiKey=${K}`)).json();   // free
    const now = Date.now();
    let games = (Array.isArray(ev) ? ev : []).filter((g) => { const t = new Date(g.commence_time).getTime(); return t > now + 15 * 60e3 && t < now + (lg === 'NBA' ? 8 : 5) * 3600e3; })
      .sort((a, b) => new Date(a.commence_time) - new Date(b.commence_time));
    if (lg === 'NCAAB') games = games.slice(0, NCAAB_MAX);
    for (const g of games) {
      if (led.credits[day] + 3 > DAY_CAP) { console.log('deriv: daily cap reached'); break; }
      if (left != null && left < FLOOR) { console.log('deriv: credit floor reached'); break; }
      const r = await fetch(`https://api.the-odds-api.com/v4/sports/${sport}/events/${g.id}/odds?apiKey=${K}&bookmakers=${BOOKS}&markets=${MARKETS}&oddsFormat=american`);
      left = Number(r.headers.get('x-requests-remaining')); led.credits[day] += Number(r.headers.get('x-requests-last') || 0);
      if (!r.ok) { console.log('deriv: HTTP', r.status, g.home_team); continue; }
      const j = await r.json();
      const bks = Object.fromEntries((j.bookmakers || []).map((b) => [b.key, b]));
      if (!bks.pinnacle) continue;
      for (const mkey of MARKETS.split(',')) {
        // group outcomes into two-way markets keyed by (team for team_totals) + line
        const pairs = {};   // key -> book -> {a:{name,price,point}, b:{...}}
        for (const [bk, B] of Object.entries(bks)) {
          const m = (B.markets || []).find((x) => x.key === mkey); if (!m) continue;
          for (const o of m.outcomes || []) {
            const team = mkey === 'team_totals' ? o.description : '';
            const pt = mkey === 'spreads_h1' ? Math.abs(o.point) : o.point;
            const key = `${team}|${pt}`;
            const side = mkey === 'spreads_h1' ? o.name : o.name;     // team name or Over/Under
            ((pairs[key] ||= {})[bk] ||= {})[side] = { price: o.price, point: o.point };
          }
        }
        for (const [key, byBook] of Object.entries(pairs)) {
          const pin = byBook.pinnacle; if (!pin || Object.keys(pin).length !== 2) continue;
          const sides = Object.keys(pin);
          for (const side of sides) {
            const other = sides.find((s) => s !== side);
            if (mkey === 'spreads_h1' && pin[side].point + pin[other].point !== 0) continue;
            const pFair = imp(pin[side].price) / (imp(pin[side].price) + imp(pin[other].price));
            for (const bk of US) {
              const x = byBook[bk]?.[side], y = byBook[bk]?.[other]; if (!x || !y || x.point !== pin[side].point) continue;
              if (x.price < -250 || x.price > 250) continue;
              const pinEv = pFair * dec(x.price) - 1;
              if (pinEv < 0.02) continue;
              const others = US.filter((b) => b !== bk && byBook[b]?.[side] && byBook[b]?.[other] && byBook[b][side].point === x.point)
                .map((b) => imp(byBook[b][side].price) / (imp(byBook[b][side].price) + imp(byBook[b][other].price)));
              const cons = others.length >= 2 ? median(others) * dec(x.price) - 1 : null;
              const [team] = key.split('|');
              const id = `d_${lg}_${g.id}_${mkey}_${team}_${side}_${x.point}_${bk}`;
              if (have.has(id)) continue;
              have.add(id);
              led.picks.push({ pick_id: id, league: lg, event_id: g.id, commence_time: g.commence_time, home: g.home_team, away: g.away_team, mk: mkey, team: team || null, side, line: x.point,
                book: bk, mine: MINE.includes(bk), price: x.price, pin_fair: Number(pFair.toFixed(4)), pin_ev: Number(pinEv.toFixed(4)), cons_ev: cons == null ? null : Number(cons.toFixed(4)), n_others: others.length,
                agree: cons != null && cons >= 0.01, logged_at: new Date().toISOString(), status: 'OPEN', pnl: 0 });
            }
          }
        }
      }
    }
  }
  console.log(`deriv scan: ${led.picks.filter((p) => p.status === 'OPEN').length} open, credits today ${led.credits[day]}, left ${left}`);
}

if (MODE === 'grade') {
  const open = led.picks.filter((p) => p.status === 'OPEN' && new Date(p.commence_time).getTime() < Date.now() - 3.5 * 3600e3);
  const days = [...new Set(open.map((p) => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York' }).format(new Date(p.commence_time)).replace(/-/g, '')))];
  const box = [];
  for (const d of days) for (const [lg, path] of [['NBA', 'nba'], ['NCAAB', 'mens-college-basketball']]) {
    try {
      const j = await (await fetch(`https://site.api.espn.com/apis/site/v2/sports/basketball/${path}/scoreboard?dates=${d}&limit=500${lg === 'NCAAB' ? '&groups=50' : ''}`)).json();
      for (const e of j.events || []) {
        const c = e.competitions?.[0]; if (!c || !c.status?.type?.completed) continue;
        const team = (ha) => c.competitors.find((x) => x.homeAway === ha);
        const ls = (t) => (t.linescores || []).map((x) => Number(x.value ?? x.displayValue));
        const h = team('home'), a = team('away');
        const half = (t) => lg === 'NBA' ? ls(t).slice(0, 2).reduce((s, v) => s + v, 0) : ls(t)[0];
        box.push({ lg, start: e.date, home: h.team.displayName, away: a.team.displayName, hs: Number(h.score), as: Number(a.score), h1: half(h), a1: half(a) });
      }
    } catch (e) { console.log('espn error', d, lg, e.message); }
  }
  let graded = 0;
  for (const p of open) {
    const b = box.find((x) => x.lg === p.league && Math.abs(new Date(x.start) - new Date(p.commence_time)) < 12 * 3600e3 && hit(x.home, p.home) && hit(x.away, p.away));
    if (!b || !Number.isFinite(b.h1) || !Number.isFinite(b.a1)) continue;
    let m;
    if (p.mk === 'spreads_h1') { const isHome = hit(p.side, p.home); m = (isHome ? b.h1 - b.a1 : b.a1 - b.h1) + p.line; }
    else if (p.mk === 'totals_h1') { const t = b.h1 + b.a1; m = p.side === 'Over' ? t - p.line : p.line - t; }
    else { const s = hit(p.team, p.home) ? b.hs : b.as; m = p.side === 'Over' ? s - p.line : p.line - s; }
    p.status = m > 0 ? 'WIN' : m < 0 ? 'LOSS' : 'PUSH'; p.pnl = p.status === 'WIN' ? Number((dec(p.price) - 1).toFixed(4)) : p.status === 'LOSS' ? -1 : 0; graded++;
  }
  console.log(`deriv grade: ${graded} graded of ${open.length} due`);
}
led.last_run = new Date().toISOString();
fs.writeFileSync(FILE, JSON.stringify(led));
