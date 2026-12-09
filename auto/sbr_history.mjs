// SportsbookReview NCAAB per-book opening/latest spreads + totals collector (GitHub Actions -> odds-data branch).
// env: START, END (YYYYMMDD), OUT (dir). Writes OUT/sbr/YYYYMM.jsonl.gz, one JSON row per game.
import fs from 'node:fs'; import path from 'node:path'; import zlib from 'node:zlib';
const UA = { 'user-agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36', accept: 'text/html' };
const { START, END, OUT } = process.env;
const sleep = ms => new Promise(r => setTimeout(r, ms));
const iso = d => `${d.slice(0, 4)}-${d.slice(4, 6)}-${d.slice(6, 8)}`;
const inSeason = d => { const m = +d.slice(4, 6), dd = +d.slice(6, 8); return m >= 11 || m <= 3 || (m === 4 && dd <= 10); };

async function page(day, kind) {
  const u = kind === 'spread'
    ? `https://www.sportsbookreview.com/betting-odds/ncaa-basketball/?date=${iso(day)}`
    : `https://www.sportsbookreview.com/betting-odds/ncaa-basketball/totals/full-game/?date=${iso(day)}`;
  for (let a = 0; a < 3; a++) {
    try {
      const r = await fetch(u, { headers: UA });
      if (r.status === 200) {
        const t = await r.text();
        const m = t.match(/<script id="__NEXT_DATA__" type="application\/json">(.*?)<\/script>/s);
        if (!m) return [];
        const j = JSON.parse(m[1]);
        return (j.props?.pageProps?.oddsTables || []).flatMap(tb => tb?.oddsTableModel?.gameRows || []);
      }
      if (r.status === 404) return [];
    } catch (e) { /* retry */ }
    await sleep(3000 * (a + 1));
  }
  stats.errors++; return null;
}
const ln = l => l ? { hs: l.homeSpread, hp: l.homeOdds, ap: l.awayOdds, t: l.total, op: l.overOdds, up: l.underOdds } : null;
const stats = { days: 0, games: 0, with_books: 0, errors: 0 };
const buckets = {};
let d = new Date(Date.UTC(+START.slice(0, 4), +START.slice(4, 6) - 1, +START.slice(6, 8)));
const end = new Date(Date.UTC(+END.slice(0, 4), +END.slice(4, 6) - 1, +END.slice(6, 8)));
for (; d <= end; d.setUTCDate(d.getUTCDate() + 1)) {
  const day = d.toISOString().slice(0, 10).replace(/-/g, '');
  if (!inSeason(day)) continue;
  const sp = await page(day, 'spread'); await sleep(1200);
  const to = await page(day, 'total'); await sleep(1200);
  if (!sp && !to) continue;
  stats.days++;
  const games = {};
  for (const [kind, rows] of [['s', sp || []], ['t', to || []]]) {
    for (const g of rows) {
      const v = g.gameView || {}; const id = v.gameId; if (!id) continue;
      const G = games[id] ||= { day, gid: id, start: v.startDate, status: v.gameStatusText, home: v.homeTeam?.fullName, away: v.awayTeam?.fullName,
        hs: v.homeTeamScore, as: v.awayTeamScore, books: {}, cons: v.consensus || null };
      for (const o of g.oddsViews || []) {
        if (!o?.sportsbook) continue;
        const B = G.books[o.sportsbook] ||= {};
        B[kind + 'o'] = ln(o.openingLine); B[kind + 'c'] = ln(o.currentLine);
      }
    }
  }
  const mon = day.slice(0, 6);
  for (const G of Object.values(games)) {
    stats.games++; if (Object.keys(G.books).length) stats.with_books++;
    (buckets[mon] ||= []).push(JSON.stringify(G));
  }
  if (stats.days % 10 === 0) console.log(day, JSON.stringify(stats));
}
fs.mkdirSync(path.join(OUT, 'sbr'), { recursive: true });
for (const [mon, rows] of Object.entries(buckets)) {
  const f = path.join(OUT, 'sbr', `${mon}.jsonl.gz`);
  let prev = [];
  if (fs.existsSync(f)) prev = zlib.gunzipSync(fs.readFileSync(f)).toString().split('\n').filter(Boolean);
  const keep = new Map(prev.map(r => [JSON.parse(r).gid, r]));
  for (const r of rows) keep.set(JSON.parse(r).gid, r);
  fs.writeFileSync(f, zlib.gzipSync([...keep.values()].join('\n') + '\n'));
}
fs.writeFileSync(path.join(OUT, `last_run_sbr_${START}_${END}.json`), JSON.stringify({ START, END, stats, at: new Date().toISOString() }, null, 1));
console.log('done', JSON.stringify(stats));
