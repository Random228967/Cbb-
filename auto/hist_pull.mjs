// One-off research pull: historical odds snapshots from The Odds API (Pinnacle + US books) for backtesting.
// env: ODDS_API_KEY, SPORT (basketball_ncaab|basketball_nba), DATES (comma list YYYY-MM-DD), TIMES (comma list of ET hours like 10,13,16,18.5),
//      FLOOR (stop when credits remaining would drop below this), OUT (dir). Writes OUT/<sport>/<date>.json = { snaps: [{at, requested, data}] }.
// Cost: 10 credits x markets x 1 (bookmakers param, <=10 books = 1 region) = 30 credits per snapshot.
import { ODDS_API_KEY, oddsOff } from './odds_switch.mjs';
import fs from 'node:fs';
const { ODDS_API_KEY: K, SPORT, DATES = '', TIMES = '', FLOOR = '10000', OUT = 'out', MARKETS = 'h2h,spreads,totals' } = process.env;
if (oddsOff) { console.log('Odds API switched off (auto/notify.json odds_api)'); process.exit(0); }
const BOOKS = 'pinnacle,draftkings,fanduel,fanatics,betmgm,williamhill_us,betrivers,espnbet,betonlineag,lowvig';
const floor = Number(FLOOR);
// ET hour -> UTC ISO for a date (handles DST by checking the ET offset of that date)
const etToUtc = (d, h) => {
  const hh = Math.floor(h), mm = Math.round((h - hh) * 60);
  for (const off of [5, 4]) {
    const t = new Date(`${d}T${String(hh + off).padStart(2, '0')}:${String(mm).padStart(2, '0')}:00Z`);
    if (hh + off >= 24) continue;
    const et = new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', hour: 'numeric', hour12: false }).format(t);
    if (Number(et) % 24 === hh) return t.toISOString().replace('.000', '');
  }
  return null;
};
let left = null, spent = 0;
fs.mkdirSync(`${OUT}/${SPORT}`, { recursive: true });
outer: for (const d of DATES.split(',').filter(Boolean)) {
  const file = `${OUT}/${SPORT}/${d}.json`;
  const rec = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : { sport: SPORT, date: d, books: BOOKS, snaps: [] };
  for (const h of TIMES.split(',').filter(Boolean).map(Number)) {
    const at = etToUtc(d, h); if (!at) continue;
    if (rec.snaps.some((s) => s.requested === at)) continue;
    const cost = 10 * MARKETS.split(',').length;
    if (left != null && left - cost < floor) { console.log(`HIST stop: ${left} credits left, floor ${floor}`); break outer; }
    const u = `https://api.the-odds-api.com/v4/historical/sports/${SPORT}/odds?apiKey=${K}&bookmakers=${BOOKS}&markets=${MARKETS}&oddsFormat=american&date=${at}`;
    let r, j;
    for (let a = 0; a < 3; a++) { r = await fetch(u); if (r.ok) break; await new Promise((s) => setTimeout(s, 2000)); }
    left = Number(r.headers.get('x-requests-remaining')); spent += Number(r.headers.get('x-requests-last') || 0);
    if (!r.ok) { console.log('HIST error', r.status, (await r.text()).slice(0, 200)); continue; }
    j = await r.json();
    rec.snaps.push({ requested: at, at: j.timestamp, data: j.data });
    console.log(`HIST ${SPORT} ${d} ${h}h -> ${j.timestamp}: ${j.data.length} games, books seen ${[...new Set(j.data.flatMap((g) => g.bookmakers.map((b) => b.key)))].join('/')}, credits left ${left}`);
  }
  fs.writeFileSync(file, JSON.stringify(rec));
}
console.log(`HIST done: spent ${spent}, credits left ${left}`);
