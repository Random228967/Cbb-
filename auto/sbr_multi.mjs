// SportsbookReview per-book OPENING and CLOSING lines + final scores, any sport (GitHub Actions -> odds-data branch).
// env: SPORT (SBR slug), START, END (YYYYMMDD), OUT (dir). Writes OUT/sbr2/<SPORT>/YYYYMM.jsonl.gz, one JSON row per game.
// Markets: s = spread (for soccer the main page is the 3-way moneyline -> x), m = moneyline, t = totals.
import fs from 'node:fs'; import path from 'node:path'; import zlib from 'node:zlib';
const UA = { 'user-agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36', accept: 'text/html' };
const { SPORT, START, END, OUT } = process.env;
const SOCCER = /premier-league|soccer|liga|serie-a|bundesliga/.test(SPORT);
const sleep = ms => new Promise(r => setTimeout(r, ms));
const iso = d => `${d.slice(0, 4)}-${d.slice(4, 6)}-${d.slice(6, 8)}`;
const PAGES = SOCCER ? [['x', ''], ['t', 'totals/full-game/']] : [['s', ''], ['m', 'money-line/full-game/'], ['t', 'totals/full-game/']];
const stats = { days: 0, games: 0, with_books: 0, finals: 0, errors: 0 };
async function page(day, suffix) {
  const u = `https://www.sportsbookreview.com/betting-odds/${SPORT}/${suffix}?date=${iso(day)}`;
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
const ln = (l) => l ? { hs: l.homeSpread, as: l.awaySpread, hp: l.homeOdds, ap: l.awayOdds, dp: l.drawOdds, t: l.total, op: l.overOdds, up: l.underOdds } : null;
const buckets = {};
const d = new Date(Date.UTC(+START.slice(0, 4), +START.slice(4, 6) - 1, +START.slice(6, 8)));
const end = new Date(Date.UTC(+END.slice(0, 4), +END.slice(4, 6) - 1, +END.slice(6, 8)));
for (; d <= end; d.setUTCDate(d.getUTCDate() + 1)) {
  const day = d.toISOString().slice(0, 10).replace(/-/g, '');
  const games = {}; let any = false;
  for (const [kind, suffix] of PAGES) {
    const rows = await page(day, suffix); await sleep(900);
    if (!rows || !rows.length) { if (kind === PAGES[0][0]) break; else continue; }   // no games on the main page: skip the day
    any = true;
    for (const g of rows) {
      const v = g.gameView || {}; const id = v.gameId; if (!id) continue;
      const G = games[id] ||= { day, gid: id, start: v.startDate, status: v.gameStatusText, home: v.homeTeam?.fullName, away: v.awayTeam?.fullName,
        hs: v.homeTeamScore, as: v.awayTeamScore, books: {} };
      for (const o of g.oddsViews || []) {
        if (!o?.sportsbook) continue;
        const B = G.books[o.sportsbook] ||= {};
        B[kind + 'o'] = ln(o.openingLine); B[kind + 'c'] = ln(o.currentLine);
      }
    }
  }
  if (!any) continue;
  stats.days++;
  for (const G of Object.values(games)) {
    stats.games++; if (Object.keys(G.books).length) stats.with_books++; if (Number.isFinite(G.hs) && Number.isFinite(G.as)) stats.finals++;
    (buckets[day.slice(0, 6)] ||= []).push(JSON.stringify(G));
  }
  if (stats.days % 10 === 0) console.log(SPORT, day, JSON.stringify(stats));
}
const dir = path.join(OUT, 'sbr2', SPORT); fs.mkdirSync(dir, { recursive: true });
for (const [mon, rows] of Object.entries(buckets)) fs.writeFileSync(path.join(dir, `${mon}.jsonl.gz`), zlib.gzipSync(rows.join('\n') + '\n'));
fs.writeFileSync(path.join(OUT, `last_run_sbr2_${SPORT}_${START}_${END}.json`), JSON.stringify({ SPORT, START, END, stats, at: new Date().toISOString() }, null, 1));
console.log('done', SPORT, JSON.stringify(stats));
