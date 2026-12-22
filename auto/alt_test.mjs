// PAPER TEST ONLY (Dec 14 2026): "safer alt leg". Never bets, never alerts.
// Idea: when an AGREE bet is found on a spread/total, the same book's BOUGHT alternate lines (e.g. +2.5, +4.5 pts) may carry a similar
// edge at a much higher win rate (Dec 14 kill-check: DK/FD bought alt points cost about the same hold as the main line; selling points
// is far worse). This logs the book's alt ladder on the bet side right after the pick, prices every rung against Pinnacle's no-vig main
// line (normal margin model; research re-grades with empirical distributions), and grades every rung from the ev ledger's final score.
// MODE=scan: picks in ev_ledger.json tagged AGREE (agree_rule/both_agree) or alerted, spreads/totals, NCAAB/NBA, logged < 90 min ago.
//            2 Odds API credits per pick, ALT_DAY_CAP credits/day (default 6), never below FLOOR credits left.
// KILL RULE (pre-registered Dec 14, from the Muse critique): after 20 logged picks, if the median edge of the +1.5..+4.5 bought rungs
// (vs Pinnacle's own alt no-vig where offered, else the model) is < 1% while the main-line edge is >= 2%, the carry-over idea is dead.
// MODE=grade: grades open rows once the ev ledger has the final score. Writes alt_ledger.json on main.
import { ODDS_API_KEY, oddsOff } from './odds_switch.mjs';
import fs from 'node:fs';
const env = process.env, K = ODDS_API_KEY, MODE = env.MODE || 'scan';
if (oddsOff && MODE !== 'grade') { console.log('Odds API switched off (auto/notify.json odds_api): nothing fetched'); process.exit(0); }
const FILE = 'alt_ledger.json', DAY_CAP = Number(env.ALT_DAY_CAP ?? 2)   /* Dec 22: 6 -> 2, credit budget */, FLOOR = Number(env.ALT_FLOOR || 3000);
const OA = { NCAAB: 'basketball_ncaab', NBA: 'basketball_nba' };
const BOOK = { draftkings: 'draftkings', fanduel: 'fanduel', fanatics: 'fanatics' };
// Dec 15 kill-check (markets endpoint, 4 NCAAB games): the Odds API exposes NO alternate_spreads/totals for FanDuel or Fanatics in NCAAB
// (DK and Pinnacle yes; NBA all three). Those picks would cost 2 credits for an empty ladder, so skip them.
const NO_ALTS = { NCAAB: new Set(['fanduel', 'fanatics']) };
const SD = { NCAAB: { s: 11.0, t: 17.0 }, NBA: { s: 12.0, t: 18.0 } };
const imp = (o) => (o < 0 ? -o / (-o + 100) : 100 / (o + 100)), dec = (o) => (o > 0 ? 1 + o / 100 : 1 + 100 / -o);
const Phi = (x) => { const t = 1 / (1 + 0.2316419 * Math.abs(x)), d = 0.3989423 * Math.exp(-x * x / 2), p = d * t * (0.3193815 + t * (-0.3565638 + t * (1.781478 + t * (-1.821256 + t * 1.330274)))); return x > 0 ? 1 - p : p; };
const PhiInv = (p) => { let lo = -8, hi = 8; for (let i = 0; i < 80; i++) { const m = (lo + hi) / 2; if (Phi(m) < p) lo = m; else hi = m; } return (lo + hi) / 2; };
const norm = (x) => String(x || '').toLowerCase().replace(/\(.*?\)/g, ' ').replace(/['’.]/g, '').replace(/&/g, ' and ').replace(/[^a-z0-9 ]/g, ' ').replace(/\b(saint|state|st)\b/g, 'st').replace(/\s+/g, ' ').trim();
const hit = (a, b) => { const x = norm(a), y = norm(b); return x.length >= 3 && y.length >= 3 && (x === y || x.startsWith(y + ' ') || y.startsWith(x + ' ')); };
const etDay = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York' }).format(new Date());
const led = fs.existsSync(FILE) ? JSON.parse(fs.readFileSync(FILE, 'utf8')) : { schema: 'alt_test_v1', note: 'PAPER TEST ONLY: bought alt lines on AGREE picks. Never bets.', rows: [], credits: {} };
const ev = JSON.parse(fs.readFileSync('ev_ledger.json', 'utf8')).picks || [];
const have = new Set(led.rows.map((r) => r.pick_id));
let changed = false;

if (MODE === 'scan') {
  const day = etDay(); let used = led.credits[day] || 0, left = null;
  const now = Date.now();
  const cands = ev.filter((p) => (p.agree_rule || p.both_agree || p.alerted_at) && ['s', 't'].includes(p.mk) && OA[p.league] && BOOK[p.book] && !NO_ALTS[p.league]?.has(p.book) && p.status === 'OPEN'
    && !have.has(p.pick_id) && new Date(p.commence_time).getTime() > now + 10 * 60e3 && now - new Date(p.alerted_at || p.logged_at).getTime() < 90 * 60e3);
  console.log(`alt test: ${cands.length} candidate picks, credits today ${used}/${DAY_CAP}`);
  const evCache = {};
  for (const p of cands) {
    if (used + 2 > DAY_CAP || (left != null && left < FLOOR)) { console.log('cap reached'); break; }
    const sp = OA[p.league];
    evCache[sp] ||= await (await fetch(`https://api.the-odds-api.com/v4/sports/${sp}/events?apiKey=${K}`)).json();   // free endpoint
    const e = (evCache[sp] || []).find((x) => Math.abs(new Date(x.commence_time) - new Date(p.commence_time)) < 12 * 3600e3 &&
      ((hit(x.home_team, p.home) && hit(x.away_team, p.away)) || (hit(x.home_team, p.away) && hit(x.away_team, p.home))));
    if (!e) { console.log('no event match for', p.pick_id); continue; }
    const mk = p.mk === 's' ? 'spreads,alternate_spreads' : 'totals,alternate_totals';
    const r = await fetch(`https://api.the-odds-api.com/v4/sports/${sp}/events/${e.id}/odds?apiKey=${K}&markets=${mk}&bookmakers=pinnacle,${BOOK[p.book]}&oddsFormat=american`);
    used += Number(r.headers.get('x-requests-last') || 2); left = Number(r.headers.get('x-requests-remaining')); led.credits[day] = used; changed = true;
    if (!r.ok) { console.log('odds HTTP', r.status); continue; }
    const j = await r.json();
    const bk = Object.fromEntries((j.bookmakers || []).map((b) => [b.key, Object.fromEntries(b.markets.map((m) => [m.key, m.outcomes]))]));
    const pin = bk.pinnacle?.[p.mk === 's' ? 'spreads' : 'totals'];
    // Pinnacle's own ladder (main + alts, both sides): model-free fair price at the SAME line where Pinnacle offers it (Dec 14 critique)
    const pinAll = [...(pin || []), ...(bk.pinnacle?.[p.mk === 's' ? 'alternate_spreads' : 'alternate_totals'] || [])];
    const pinFairAt = (o) => {
      const same = pinAll.filter((x) => (p.mk === 's' ? (x.name === o.name ? x.point === o.point : x.point === -o.point) : x.point === o.point));
      const a = same.find((x) => x.name === o.name), b = same.find((x) => x.name !== o.name);
      return a && b ? imp(a.price) / (imp(a.price) + imp(b.price)) : null;
    };
    const mine = bk[BOOK[p.book]] || {};
    // bet side's outcome name in Odds API terms
    const sideTeam = p.side === 'home' ? p.home : p.side === 'away' ? p.away : null;
    const isSide = (o) => (p.mk === 't' ? o.name.toLowerCase() === p.side : hit(o.name, sideTeam));
    let fairMu = null;   // spreads: fair margin for the SIDE; totals: fair total
    if (pin && pin.length === 2) {
      const a = pin.find(isSide), b = pin.find((o) => !isSide(o));
      if (a && b) {
        const pa = imp(a.price) / (imp(a.price) + imp(b.price)), sd = SD[p.league][p.mk];
        fairMu = p.mk === 's' ? sd * PhiInv(pa) - a.point : (p.side === 'over' ? a.point + sd * PhiInv(pa) : a.point - sd * PhiInv(pa));
      }
    }
    const ladder = [...(mine[p.mk === 's' ? 'spreads' : 'totals'] || []), ...(mine[p.mk === 's' ? 'alternate_spreads' : 'alternate_totals'] || [])].filter(isSide)
      .map((o) => {
        const sd = SD[p.league][p.mk];
        const bought = p.mk === 's' ? o.point - Number(p.line) : (p.side === 'over' ? Number(p.line) - o.point : o.point - Number(p.line));
        let fp = null;
        if (fairMu != null) fp = p.mk === 's' ? Phi((fairMu + o.point) / sd) : (p.side === 'over' ? Phi((fairMu - o.point) / sd) : Phi((o.point - fairMu) / sd));
        const pf = pinFairAt(o);
        return { L: o.point, price: o.price, bought: Number(bought.toFixed(1)), fair_p: fp && Number(fp.toFixed(4)), ev: fp && Number((fp * dec(o.price) - 1).toFixed(4)),
          pin_p: pf && Number(pf.toFixed(4)), pin_ev: pf && Number((pf * dec(o.price) - 1).toFixed(4)) };
      })
      .filter((x) => x.bought >= -0.01 && x.bought <= 10.01).sort((a, b) => a.bought - b.bought);
    led.rows.push({ pick_id: p.pick_id, league: p.league, mk: p.mk, side: p.side, book: p.book, home: p.home, away: p.away, commence_time: p.commence_time,
      pick_line: Number(p.line), pick_price: Number(p.price), logged_at: p.logged_at, alerted_at: p.alerted_at || null, fetched_at: new Date().toISOString(),
      lag_min: Math.round((Date.now() - new Date(p.alerted_at || p.logged_at).getTime()) / 6e4),
      pin_main: pin || null, pin_ladder: pinAll.map((x) => [x.name, x.point, x.price]), fair_mu: fairMu && Number(fairMu.toFixed(2)), ladder, status: 'OPEN' });
    console.log(`logged ${p.pick_id}: ${ladder.length} rungs`);
  }
} else {
  const byId = Object.fromEntries(ev.map((p) => [p.pick_id, p]));
  for (const r of led.rows) {
    if (r.status !== 'OPEN') continue;
    const p = byId[r.pick_id]; if (!p || !p.score || !/^(WIN|LOSS|PUSH)$/.test(p.status)) continue;
    const m = String(p.score).match(/(\d+)\s*@\s*.*?(\d+)\s*$/); if (!m) continue;
    const as = Number(m[1]), hs = Number(m[2]);
    for (const x of r.ladder) {
      let mg;
      if (r.mk === 's') mg = (r.side === 'home' ? hs - as : as - hs) + x.L;
      else mg = r.side === 'over' ? hs + as - x.L : x.L - hs - as;
      x.res = mg > 0 ? 'WIN' : mg < 0 ? 'LOSS' : 'PUSH'; x.pnl = mg > 0 ? Number((dec(x.price) - 1).toFixed(4)) : mg < 0 ? -1 : 0;
    }
    r.status = 'GRADED'; r.score = p.score; r.graded_at = new Date().toISOString(); changed = true;
  }
}
led.last_run = new Date().toISOString();
if (changed || MODE === 'scan') fs.writeFileSync(FILE, JSON.stringify(led, null, 1));
console.log('done', MODE, 'rows', led.rows.length);
