// TEST-ONLY research collector (Dec 14 2026): historical FIRST-HALF lines (SportsbookReview, 8 US books, opening + latest) and
// first-half SCORES (ESPN scoreboard linescores) for NCAAB and NBA. Free, no Odds API credits. Used to build and test our own
// derived-market prices (1H spread/total from the full-game line). env: START, END (YYYYMMDD), OUT (dir).
// Writes OUT/h1/sbr_<sport>_<YYYYMM>.jsonl.gz (one row per SBR game) and OUT/h1/espn_<sport>_<YYYYMM>.jsonl.gz (one row per ESPN game).
import fs from 'node:fs'; import zlib from 'node:zlib';
const UA = { 'user-agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36', accept: 'text/html' };
const { START, END, OUT } = process.env;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const iso = (d) => `${d.slice(0, 4)}-${d.slice(4, 6)}-${d.slice(6, 8)}`;
const next = (d) => { const x = new Date(iso(d) + 'T12:00:00Z'); x.setUTCDate(x.getUTCDate() + 1); return x.toISOString().slice(0, 10).replace(/-/g, ''); };
const inSeason = (d) => { const m = +d.slice(4, 6), dd = +d.slice(6, 8); return m >= 11 || m <= 3 || (m === 10 && dd >= 20) || (m === 4 && dd <= 15); };
const SP = { 'ncaa-basketball': 'mens-college-basketball', 'nba-basketball': 'nba' };
async function sbr(sport, kind, day) {
  const u = `https://www.sportsbookreview.com/betting-odds/${sport}/${kind}/1st-half/?date=${iso(day)}`;
  for (let a = 0; a < 3; a++) {
    try {
      const r = await fetch(u, { headers: UA });
      if (r.status === 404) return [];
      if (r.ok) { const m = (await r.text()).match(/<script id="__NEXT_DATA__" type="application\/json">(.*?)<\/script>/s); return m ? (JSON.parse(m[1]).props?.pageProps?.oddsTables || []).flatMap((t) => t?.oddsTableModel?.gameRows || []) : []; }
    } catch (e) { /* retry */ }
    await sleep(3000 * (a + 1));
  }
  return null;
}
async function espn(sport, day) {
  const u = `https://site.api.espn.com/apis/site/v2/sports/basketball/${SP[sport]}/scoreboard?dates=${day}&limit=500${sport === 'ncaa-basketball' ? '&groups=50' : ''}`;
  for (let a = 0; a < 3; a++) { try { const r = await fetch(u); if (r.ok) return await r.json(); } catch (e) { /* retry */ } await sleep(3000 * (a + 1)); }
  return null;
}
const buf = {};
const push = (k, o) => (buf[k] ||= []).push(JSON.stringify(o));
let d = START, n = 0;
while (d <= END) {
  if (inSeason(d)) for (const sport of Object.keys(SP)) {
    const G = new Map();
    for (const kind of ['pointspread', 'totals']) {
      const rows = await sbr(sport, kind, d); await sleep(1500);
      for (const g of rows || []) {
        const v = g.gameView || {}; if (!v.gameId) continue;
        const o = G.get(v.gameId) || { day: d, gid: v.gameId, start: v.startDate, status: v.gameStatusText, home: v.homeTeam?.fullName, away: v.awayTeam?.fullName, hs: v.homeTeamScore, as: v.awayTeamScore, books: {} };
        for (const x of g.oddsViews || []) {
          if (!x?.sportsbook) continue; const B = (o.books[x.sportsbook] ||= {});
          const f = (l) => l && (kind === 'pointspread' ? [l.homeSpread, l.homeOdds, l.awayOdds] : [l.total, l.overOdds, l.underOdds]);
          if (kind === 'pointspread') { B.s1o = f(x.openingLine); B.s1c = f(x.currentLine); } else { B.t1o = f(x.openingLine); B.t1c = f(x.currentLine); }
        }
        G.set(v.gameId, o);
      }
    }
    for (const o of G.values()) push(`sbr_${sport}_${d.slice(0, 6)}`, o);
    const j = await espn(sport, d); await sleep(800);
    for (const e of j?.events || []) {
      const c = e.competitions?.[0]; if (!c || !c.status?.type?.completed) continue;
      const h = c.competitors.find((x) => x.homeAway === 'home'), a = c.competitors.find((x) => x.homeAway === 'away');
      const ls = (t) => (t.linescores || []).map((p) => Number(p.value ?? p.displayValue));
      push(`espn_${sport}_${d.slice(0, 6)}`, { day: d, id: e.id, date: e.date, neutral: !!c.neutralSite, home: h.team.displayName, away: a.team.displayName, hid: h.team.id, aid: a.team.id,
        hs: Number(h.score), as: Number(a.score), hl: ls(h), al: ls(a) });
    }
    n++;
  }
  d = next(d);
}
fs.mkdirSync(`${OUT}/h1`, { recursive: true });
for (const [k, rows] of Object.entries(buf)) fs.writeFileSync(`${OUT}/h1/${k}.jsonl.gz`, zlib.gzipSync(rows.join('\n') + '\n'));
console.log(`done: ${n} sport-days, files ${Object.keys(buf).length}, rows ${Object.values(buf).reduce((s, r) => s + r.length, 0)}`);
