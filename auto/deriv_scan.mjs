// Live TEST (no bets, no alerts): first-half lines and team totals vs Pinnacle and the other books.
// Idea: when Pinnacle moves a full-game line on news, US books are often slower to move the derived markets (1st half, team totals).
// MODE=scan: Odds API event odds for NBA games and the next college basketball games (3 credits per game), logs any price at
//            DraftKings/FanDuel/Fanatics (and the other US books, for comparison) that beats Pinnacle's no-vig price.
// MODE=grade: grades open picks from ESPN box scores (1st-half and final scores). Writes deriv_ledger.json in the repo (main).
import { ODDS_API_KEY, oddsOff } from './odds_switch.mjs';
import fs from 'node:fs';
const env = process.env, K = ODDS_API_KEY, MODE = env.MODE || 'scan';
if (oddsOff && MODE !== 'grade') { console.log('Odds API switched off (auto/notify.json odds_api): nothing fetched'); process.exit(0); }
const FILE = 'deriv_ledger.json';
const BOOKS = 'pinnacle,draftkings,fanduel,fanatics,betmgm,williamhill_us,betrivers,espnbet,betonlineag,lowvig';
const MINE = ['draftkings', 'fanduel', 'fanatics'];
const US = ['draftkings', 'fanduel', 'fanatics', 'betmgm', 'williamhill_us', 'betrivers', 'espnbet'];
const MARKETS = 'spreads_h1,totals_h1,team_totals';
// Dec 21: cap 40 -> 16. Account use ran ~300 credits/day vs the ~240/day that keeps 3,000 in reserve at the ~Jan 13 reset.
const DAY_CAP = Number(env.DERIV_DAY_CAP ?? 0)   /* Dec 22: 16 -> 0, credit budget (4,356 left, ~65/day to keep 3,000 to the Jan 13 reset) */, FLOOR = Number(env.DERIV_FLOOR || 3000), NCAAB_MAX = Number(env.NCAAB_MAX || 10);
const imp = (o) => (o < 0 ? -o / (-o + 100) : 100 / (o + 100)), dec = (o) => (o > 0 ? 1 + o / 100 : 1 + 100 / -o);
const median = (a) => { const s = [...a].sort((x, y) => x - y), n = s.length; return n % 2 ? s[(n - 1) / 2] : (s[n / 2 - 1] + s[n / 2]) / 2; };
const etDay = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York' }).format(new Date());
const norm = (x) => String(x || '').toLowerCase().replace(/\(.*?\)/g, ' ').replace(/['’.]/g, '').replace(/&/g, ' and ').replace(/[^a-z0-9 ]/g, ' ')
  .replace(/\buniv\b/g, 'university').replace(/\b(saint|state|st)\b/g, 'st').replace(/\s+/g, ' ').trim().replace(/^lsu new orleans\b/, 'new orleans');   // Dec 24 fix: ESPN says "LSU New Orleans", the Odds API "New Orleans"
const hit = (a, b) => { const x = norm(a), y = norm(b); return x.length >= 3 && y.length >= 3 && (x === y || x.startsWith(y + ' ') || y.startsWith(x + ' ')); };
// Dec 18 fix: network/JSON errors no longer abort the run (credits already spent would go unrecorded and caps re-spent)
const safeFetch = async (u) => { try { const r = await fetch(u); const rem = r.headers.get('x-requests-remaining'); let j = null; try { j = await r.json(); } catch (e) { /* not JSON */ } return { ok: r.ok, status: r.status, j, rem: rem == null ? null : Number(rem), last: Number(r.headers.get('x-requests-last') || 0) }; } catch (e) { console.log('fetch failed', u.split('?')[0], String(e).slice(0, 80)); return { ok: false, status: 0, j: null, rem: null, last: 0 }; } };
const getJson = async (u) => { const r = await safeFetch(u); return r.ok ? r.j : null; };
const led = fs.existsSync(FILE) ? JSON.parse(fs.readFileSync(FILE, 'utf8')) : { schema: 'deriv_test_v1', note: 'TEST ONLY: first-half and team-total prices vs Pinnacle. Never bets.', picks: [], credits: {} };
const have = new Set(led.picks.map((p) => p.pick_id));

// Dec 13 fix: the first version only compared prices at EXACTLY Pinnacle's line, but US books usually hang derivative lines 0.5-1 pt off
// Pinnacle (e.g. team total 108.5 vs 107.5), so it logged 1 pick in a day while spending ~130 credits. Now: Pinnacle's no-vig price is
// translated to the US book's line (up to 1.5 pts away) with a normal model, and each game is fetched at most twice a day
// (first time it's in range, then again inside 90 min of tip), with a lower daily cap.
const SD = { NBA: { spreads_h1: 8.0, totals_h1: 11.5, team_totals: 11.5 }, NCAAB: { spreads_h1: 7.5, totals_h1: 11.0, team_totals: 10.5 } };
const MAX_DL = 1.5;
const Phi = (x) => { const t = 1 / (1 + 0.2316419 * Math.abs(x)), d = 0.3989423 * Math.exp(-x * x / 2), p = d * t * (0.3193815 + t * (-0.3565638 + t * (1.781478 + t * (-1.821256 + t * 1.330274)))); return x > 0 ? 1 - p : p; };
const PhiInv = (p) => { // Acklam
  const a = [-39.69683028665376, 220.9460984245205, -275.9285104469687, 138.357751867269, -30.66479806614716, 2.506628277459239], b = [-54.47609879822406, 161.5858368580409, -155.6989798598866, 66.80131188771972, -13.28068155288572],
    c = [-0.007784894002430293, -0.3223964580411365, -2.400758277161838, -2.549732539343734, 4.374664141464968, 2.938163982698783], d = [0.007784695709041462, 0.3224671290700398, 2.445134137142996, 3.754408661907416], pl = 0.02425;
  if (p < pl) { const q = Math.sqrt(-2 * Math.log(p)); return (((((c[0] * q + c[1]) * q + c[2]) * q + c[3]) * q + c[4]) * q + c[5]) / ((((d[0] * q + d[1]) * q + d[2]) * q + d[3]) * q + 1); }
  if (p > 1 - pl) { const q = Math.sqrt(-2 * Math.log(1 - p)); return -(((((c[0] * q + c[1]) * q + c[2]) * q + c[3]) * q + c[4]) * q + c[5]) / ((((d[0] * q + d[1]) * q + d[2]) * q + d[3]) * q + 1); }
  const q = p - 0.5, r = q * q; return (((((a[0] * r + a[1]) * r + a[2]) * r + a[3]) * r + a[4]) * r + a[5]) * q / (((((b[0] * r + b[1]) * r + b[2]) * r + b[3]) * r + b[4]) * r + 1);
};
// two-way markets per book: [{ team, sides: { name: { price, point } } }] (spreads_h1: one market, the two team sides; totals: Over/Under per line)
function twoWay(B, mkey) {
  const m = (B.markets || []).find((x) => x.key === mkey); if (!m) return [];
  const g = {};
  for (const o of m.outcomes || []) {
    const team = mkey === 'team_totals' ? o.description || '' : '';
    const key = mkey === 'spreads_h1' ? `|${Math.abs(o.point)}` : `${team}|${o.point}`;
    ((g[key] ||= { team, sides: {} }).sides)[o.name] = { price: o.price, point: o.point };
  }
  return Object.values(g).filter((x) => Object.keys(x.sides).length === 2);
}
if (MODE === 'scan') {
  const day = etDay(); led.credits[day] = led.credits[day] || 0;
  led.fetched = led.fetched || {}; for (const d of Object.keys(led.fetched)) if (d < day) delete led.fetched[d];
  const F = (led.fetched[day] ||= {});
  let left = null, calls = 0, compared = 0, logged = 0;
  for (const [sport, lg] of [['basketball_nba', 'NBA'], ['basketball_ncaab', 'NCAAB']]) {
    const evR = await safeFetch(`https://api.the-odds-api.com/v4/sports/${sport}/events?apiKey=${K}`), ev = evR.j;   // free
    if (evR.rem != null) left = evR.rem;   // Dec 18 fix: seed the floor check before the first paid call
    const now = Date.now();
    let games = (Array.isArray(ev) ? ev : []).filter((g) => { const t = new Date(g.commence_time).getTime(); return t > now + 15 * 60e3 && t < now + (lg === 'NBA' ? 8 : 5) * 3600e3; })
      .sort((a, b) => new Date(a.commence_time) - new Date(b.commence_time));
    if (lg === 'NCAAB') games = games.slice(0, NCAAB_MAX);
    for (const g of games) {
      const mins = (new Date(g.commence_time).getTime() - now) / 60e3, f = F[g.id] || [];
      // at most twice a day per game: first look, and one more inside 90 minutes of tip
      if (f.length >= 2 || (f.length === 1 && (mins > 90 || f[0] <= 90))) continue;
      const cby = (led.credits_by ||= {}); for (const d of Object.keys(cby)) if (d < day) delete cby[d];
      const cs = (cby[day] ||= { NBA: 0, NCAAB: 0 });
      // half the daily budget per sport, so early college games can't use up the NBA's share
      if (led.credits[day] + 3 > DAY_CAP || cs[lg] + 3 > DAY_CAP / 2) { console.log(`deriv: ${lg} daily cap reached`); break; }
      if (left != null && left < FLOOR) { console.log('deriv: credit floor reached'); break; }
      const r = await safeFetch(`https://api.the-odds-api.com/v4/sports/${sport}/events/${g.id}/odds?apiKey=${K}&bookmakers=${BOOKS}&markets=${MARKETS}&oddsFormat=american`);
      left = r.rem ?? 0; const used = r.last; led.credits[day] += used; led.credits_by[day][lg] += used; calls++;
      F[g.id] = [...f, Math.round(mins)];
      if (!r.ok || !r.j) { console.log('deriv: HTTP', r.status, g.home_team); continue; }
      const j = r.j;
      const bks = Object.fromEntries((j.bookmakers || []).map((b) => [b.key, b]));
      if (!bks.pinnacle) continue;
      for (const mkey of MARKETS.split(',')) {
        const sd = SD[lg][mkey], pinMk = twoWay(bks.pinnacle, mkey);
        if (!pinMk.length) continue;
        for (const bk of US) {
          if (!bks[bk]) continue;
          for (const M of twoWay(bks[bk], mkey)) {
            const P = mkey === 'spreads_h1' ? pinMk[0] : pinMk.find((x) => !mkey.startsWith('team') || hit(x.team, M.team));
            if (!P) continue;
            const names = Object.keys(M.sides);
            for (const side of names) {
              const other = names.find((n) => n !== side), x = M.sides[side];
              const ps = P.sides[side], po = P.sides[other]; if (!ps || !po) continue;
              if (x.price < -250 || x.price > 250) continue;
              const dir = mkey === 'spreads_h1' ? 1 : side === 'Over' ? -1 : 1;
              const dL = x.point - ps.point; if (Math.abs(dL) > MAX_DL) continue;
              const pPin = imp(ps.price) / (imp(ps.price) + imp(po.price));
              const pFair = Phi(PhiInv(pPin) + dir * dL / sd);
              const pinEv = pFair * dec(x.price) - 1; compared++;
              if (pinEv < 0.02) continue;
              const others = US.filter((b) => b !== bk && bks[b]).map((b) => twoWay(bks[b], mkey).find((y) => y.sides[side] && y.sides[other] && y.sides[side].point === x.point && (!mkey.startsWith('team') || hit(y.team, M.team))))
                .filter(Boolean).map((y) => imp(y.sides[side].price) / (imp(y.sides[side].price) + imp(y.sides[other].price)));
              const cons = others.length >= 2 ? median(others) * dec(x.price) - 1 : null;
              const id = `d_${lg}_${g.id}_${mkey}_${M.team}_${side}_${x.point}_${bk}`;
              if (have.has(id)) continue;
              have.add(id); logged++;
              led.picks.push({ pick_id: id, league: lg, event_id: g.id, commence_time: g.commence_time, home: g.home_team, away: g.away_team, mk: mkey, team: M.team || null, side, line: x.point,
                book: bk, mine: MINE.includes(bk), price: x.price, pin_line: ps.point, line_diff: dL, pin_fair: Number(pFair.toFixed(4)), pin_ev: Number(pinEv.toFixed(4)), cons_ev: cons == null ? null : Number(cons.toFixed(4)), n_others: others.length,
                agree: cons != null && cons >= 0.01, logged_at: new Date().toISOString(), status: 'OPEN', pnl: 0 });
            }
          }
        }
      }
    }
  }
  console.log(`deriv scan: ${calls} games fetched, ${compared} prices compared, ${logged} logged, ${led.picks.filter((p) => p.status === 'OPEN').length} open, credits today ${led.credits[day]}, left ${left}`);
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
    const near = (x) => x.lg === p.league && Math.abs(new Date(x.start) - new Date(p.commence_time)) < 12 * 3600e3;
    let b = box.find((x) => near(x) && hit(x.home, p.home) && hit(x.away, p.away));
    if (!b) {   // Dec 21 fix: ESPN sometimes lists home/away the other way round (Syracuse/Providence Dec 19); flip it to our orientation
      const f = box.find((x) => near(x) && hit(x.home, p.away) && hit(x.away, p.home));
      if (f) b = { ...f, home: f.away, away: f.home, hs: f.as, as: f.hs, h1: f.a1, a1: f.h1 };
    }
    if (!b || !Number.isFinite(b.h1) || !Number.isFinite(b.a1)) { if (Date.now() - new Date(p.commence_time) > 72 * 3600e3) { p.status = 'VOID'; p.note = 'no ESPN result matched after 72 h (team name mismatch or postponed)'; } continue; }   // Dec 18 fix: was OPEN forever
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
