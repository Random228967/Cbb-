// PAPER TEST (Dec 14, 2026; never bets, never alerts): EPL 3-way moneylines, AGREE-style.
// Idea (research/model_study/EXPLORATION_LOG.md, X1): FanDuel/Fanatics EPL prices often sit off the market early in the week. In SBR history
// (2024-27) their opening prices that beat the other books by 3%+ beat the other books' CLOSE by ~+9-11% (FanDuel 77% positive) while
// DraftKings did not. History can't show WHEN each book opened (Gemini's critique: asynchronous openers can fake this), so this test
// checks it live: same-moment comparison against Pinnacle's no-vig price AND the other US books' median.
// MODE=scan : 1 Odds API call (h2h, 10 books incl. Pinnacle = 1 credit) for soccer_epl; logs DK/FD/Fanatics prices that beat Pinnacle's
//             no-vig by 2%+ (tag pin2) and, of those, the ones that also beat the other US books' median by 1%+ (agree = true).
//             Cap SOCCER_DAY_CAP (default 3 credits/day), never below the 3,000-credit floor.
// MODE=grade: final scores from ESPN (free), Pinnacle closing 3-way from our own archive (odds-data branch, free) -> pin_clv_ev.
import { ODDS_API_KEY, oddsOff } from './odds_switch.mjs';
import fs from 'node:fs';
const env = process.env, K = ODDS_API_KEY, MODE = env.MODE || 'scan', FILE = 'soccer_ledger.json';
if (oddsOff && MODE !== 'grade') { console.log('Odds API switched off (auto/notify.json odds_api): nothing fetched'); process.exit(0); }
const BOOKS = 'pinnacle,draftkings,fanduel,fanatics,betmgm,williamhill_us,betrivers,espnbet,betonlineag,lowvig';
const OFFSHORE = ['pinnacle', 'betonlineag', 'lowvig'];
const MINE = ['draftkings', 'fanduel', 'fanatics'];
const DAY_CAP = Number(env.SOCCER_DAY_CAP ?? 0)   /* Dec 22: 3 -> 0, credit budget; tripwire retired early (3 picks, 0-3) */, FLOOR = 3000;
const imp = (o) => (o < 0 ? -o / (-o + 100) : 100 / (o + 100)), dec = (o) => (o > 0 ? 1 + o / 100 : 1 + 100 / -o);
const median = (a) => { const s = [...a].sort((x, y) => x - y), n = s.length; return n % 2 ? s[(n - 1) / 2] : (s[n / 2 - 1] + s[n / 2]) / 2; };
const etDay = (t = new Date()) => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York' }).format(t);
const norm = (x) => String(x || '').toLowerCase().replace(/&/g, ' and ').replace(/\b(fc|afc)\b/g, ' ').replace(/[^a-z ]/g, ' ').replace(/\s+/g, ' ').trim();
const same = (a, b) => { const x = norm(a), y = norm(b); if (!x || !y) return false; if (x === y || x.startsWith(y) || y.startsWith(x)) return true;
  const w = (s) => new Set(s.split(' ').filter((t) => t.length > 3 && !['city', 'united', 'town', 'hove', 'albion'].includes(t))); const A = w(x), B = w(y); for (const t of A) if (B.has(t)) return true; return false; };
const led = fs.existsSync(FILE) ? JSON.parse(fs.readFileSync(FILE, 'utf8')) : { schema: 'soccer_test_v1', note: 'PAPER TEST ONLY (Dec 14 2026): EPL 3-way prices at DK/FD/Fanatics vs Pinnacle no-vig and the other US books. Never bets, never alerts.', picks: [], credits: {} };
led.credits ||= {};
const have = new Set(led.picks.map((p) => p.pick_id));
const OUT = ['home', 'draw', 'away'];

if (MODE === 'scan') {
  if (!K) { console.log('soccer: no ODDS_API_KEY'); process.exit(0); }
  const day = etDay(); led.credits[day] = led.credits[day] || 0;
  if (led.credits[day] + 1 > DAY_CAP) { console.log('soccer: daily cap reached'); }
  else {
    const r = await fetch(`https://api.the-odds-api.com/v4/sports/soccer_epl/odds?apiKey=${K}&bookmakers=${BOOKS}&markets=h2h&oddsFormat=american`);
    const left = Number(r.headers.get('x-requests-remaining')); led.credits[day] += Number(r.headers.get('x-requests-last') || 1);
    const evs = r.ok ? await r.json() : []; let logged = 0, compared = 0;
    if (!r.ok) console.log('soccer: HTTP', r.status, (await r.text()).slice(0, 200));
    const now = Date.now();
    for (const ev of evs) {
      const t = Date.parse(ev.commence_time); if (!(t > now + 15 * 60e3 && t < now + 8 * 864e5)) continue;
      const P = {};   // book -> [home, draw, away] american
      for (const b of ev.bookmakers || []) {
        const m = (b.markets || []).find((x) => x.key === 'h2h'); if (!m) continue;
        const g = (n) => m.outcomes.find((o) => o.name === n)?.price;
        const v = [g(ev.home_team), g('Draw'), g(ev.away_team)]; if (v.every(Number.isFinite)) P[b.key] = v;
      }
      if (!P.pinnacle) continue;
      const nv = (v) => { const q = v.map(imp), s = q[0] + q[1] + q[2]; return q.map((x) => x / s); };
      const pin = nv(P.pinnacle);
      for (const bk of MINE) {
        if (!P[bk]) continue;
        const others = Object.keys(P).filter((k) => k !== bk && !OFFSHORE.includes(k)).map((k) => nv(P[k]));
        for (let i = 0; i < 3; i++) {
          compared++;
          const price = P[bk][i], ev_pin = pin[i] * dec(price) - 1;
          const cons = others.length >= 2 ? median(others.map((o) => o[i])) : null, ev_cons = cons == null ? null : cons * dec(price) - 1;
          if (ev_pin < 0.02) continue;
          const id = `soc_${ev.id}_${OUT[i]}_${bk}`; if (have.has(id)) continue;
          led.picks.push({ pick_id: id, league: 'EPL', event_id: ev.id, home: ev.home_team, away: ev.away_team, commence_time: ev.commence_time, outcome: OUT[i],
            selection: i === 1 ? 'Draw' : (i === 0 ? ev.home_team : ev.away_team), book: bk, price, pin_p: Number(pin[i].toFixed(4)), ev_pin: Number(ev_pin.toFixed(4)),
            ev_cons: ev_cons == null ? null : Number(ev_cons.toFixed(4)), n_others: others.length, agree: ev_cons != null && ev_cons >= 0.01,
            hrs_to_start: Number(((t - now) / 36e5).toFixed(1)), snapshot: P, status: 'OPEN', pnl: 0, logged_at: new Date().toISOString() });
          have.add(id); logged++;
        }
      }
    }
    console.log(`soccer scan: ${evs.length} events, ${compared} prices compared, ${logged} logged, credits today ${led.credits[day]}, left ${left}`);
    for (const d of Object.keys(led.credits)) if (d < etDay(new Date(now - 30 * 864e5))) delete led.credits[d];
    if (Number.isFinite(left) && left < FLOOR) console.log('soccer: below credit floor; scans will stop');
  }
} else {
  const archive = {};
  async function pinClose(p) {
    const d = etDay(new Date(p.commence_time)), path = `pinnacle/${d.slice(0, 4)}/${d.slice(5, 7)}/${d.slice(8, 10)}.json`;
    if (!(path in archive)) { try { const r = await fetch(`https://raw.githubusercontent.com/Random228967/Cbb-/odds-data/${path}`); archive[path] = r.ok ? await r.json() : null; } catch (e) { archive[path] = null; } }
    const games = Object.values(archive[path]?.games || {}).filter((g) => g.lg === 'EPL' && same(g.home, p.home) && same(g.away, p.away));
    const x = games[0]?.close?.x; if (!x || !x.every(Number.isFinite)) return null;
    const q = x.map(imp), s = q[0] + q[1] + q[2]; return { p: q[OUT.indexOf(p.outcome)] / s, at: games[0].close.at };
  }
  const sb = {};
  for (const p of led.picks.filter((x) => x.status === 'OPEN' && Date.parse(x.commence_time) < Date.now() - 2.5 * 36e5)) {
    const d = p.commence_time.slice(0, 10).replace(/-/g, '');
    if (!sb[d]) { try { sb[d] = await (await fetch(`https://site.api.espn.com/apis/site/v2/sports/soccer/eng.1/scoreboard?dates=${d}&limit=50`, { headers: { 'user-agent': 'Mozilla/5.0' } })).json(); } catch (e) { sb[d] = {}; } }
    const e = (sb[d].events || []).find((e) => { const c = e.competitions?.[0]?.competitors || []; const h = c.find((x) => x.homeAway === 'home'), a = c.find((x) => x.homeAway === 'away'); return h && a && same(h.team.displayName, p.home) && same(a.team.displayName, p.away); });
    if (!e) { if (Date.parse(p.commence_time) < Date.now() - 4 * 864e5) { p.status = 'VOID'; p.note = 'no ESPN result found'; } continue; }
    const c = e.competitions[0], st = c.status?.type?.name;
    if (st === 'STATUS_POSTPONED' || st === 'STATUS_CANCELED') { p.status = 'VOID'; p.note = st; continue; }
    if (st !== 'STATUS_FULL_TIME' && st !== 'STATUS_FINAL') continue;
    const hs = Number(c.competitors.find((x) => x.homeAway === 'home').score), as = Number(c.competitors.find((x) => x.homeAway === 'away').score);
    const res = hs > as ? 'home' : hs === as ? 'draw' : 'away';
    p.score = `${hs}-${as}`; p.status = res === p.outcome ? 'WIN' : 'LOSS'; p.pnl = p.status === 'WIN' ? Number((dec(p.price) - 1).toFixed(4)) : -1; p.graded_at = new Date().toISOString();
    const pc = await pinClose(p); if (pc) { p.pin_close_p = Number(pc.p.toFixed(4)); p.pin_close_at = pc.at; p.pin_clv_ev = Number((pc.p * dec(p.price) - 1).toFixed(4)); }
  }
  const g = led.picks.filter((p) => p.status === 'WIN' || p.status === 'LOSS');
  console.log(`soccer grade: ${g.length} graded, ${g.filter((p) => p.status === 'WIN').length} wins, pnl ${g.reduce((a, p) => a + p.pnl, 0).toFixed(2)}u, open ${led.picks.filter((p) => p.status === 'OPEN').length}`);
}
led.last_run = new Date().toISOString();
fs.writeFileSync(FILE, JSON.stringify(led, null, 1));
