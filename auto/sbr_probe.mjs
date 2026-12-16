// Diagnostic: which SportsbookReview URL variants return game rows right now?
const UA = { 'user-agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36', accept: 'text/html' };
const count = (j) => { const ot = j?.props?.pageProps?.oddsTables || j?.pageProps?.oddsTables || []; return ot.flatMap((x) => x?.oddsTableModel?.gameRows || []).length; };
const base = 'https://www.sportsbookreview.com';
let build = null;
for (const u of ['/betting-odds/nba-basketball/', '/betting-odds/nba-basketball/?date=2026-12-16', '/betting-odds/nba-basketball/?date=20261216', '/betting-odds/nba-basketball/totals/full-game/?date=2026-12-16', '/betting-odds/ncaa-basketball/', '/betting-odds/nhl-hockey/', '/betting-odds/nfl-football/', '/betting-odds/college-football/']) {
  try { const r = await fetch(base + u, { headers: UA }); const t = await r.text(); const m = t.match(/<script id="__NEXT_DATA__" type="application\/json">(.*?)<\/script>/s); const j = m ? JSON.parse(m[1]) : null; build = build || j?.buildId;
    console.log(`SBR ${u}: HTTP ${r.status} games ${j ? count(j) : 'n/a'} region ${j?.props?.pageProps?.regionCode}`); } catch (e) { console.log(`SBR ${u}: ERR ${e.message}`); }
}
for (const u of [`/_next/data/${build}/betting-odds/nba-basketball.json?league=nba-basketball&date=2026-12-16`, `/_next/data/${build}/betting-odds/nba-basketball/money-line/full-game.json?date=2026-12-16`]) {
  try { const r = await fetch(base + u, { headers: { ...UA, accept: 'application/json' } }); const t = await r.text(); let n = 'n/a'; try { n = count(JSON.parse(t)); } catch (e) {} console.log(`SBR ${u.slice(0, 80)}: HTTP ${r.status} games ${n} len ${t.length}`); } catch (e) { console.log('SBR next-data ERR', e.message); }
}
