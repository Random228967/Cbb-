// Diagnostic: what does SportsbookReview return per sport/date right now?
const UA = { 'user-agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36', accept: 'text/html' };
for (const sp of ['ncaa-basketball', 'nba-basketball', 'nhl-hockey', 'nfl-football']) for (const d of ['2026-12-16', '2026-12-17']) {
  const u = `https://www.sportsbookreview.com/betting-odds/${sp}/?date=${d}`;
  try {
    const r = await fetch(u, { headers: UA }); const t = await r.text(); const m = t.match(/<script id="__NEXT_DATA__" type="application\/json">(.*?)<\/script>/s);
    let n = -1, tables = -1; if (m) { const j = JSON.parse(m[1]); const ot = j.props?.pageProps?.oddsTables || []; tables = ot.length; n = ot.flatMap((x) => x?.oddsTableModel?.gameRows || []).length; }
    console.log(`SBR ${sp} ${d}: HTTP ${r.status} len ${t.length} nextdata ${!!m} tables ${tables} games ${n} ${/captcha|cloudflare|just a moment/i.test(t) ? 'BLOCKED?' : ''}`);
  } catch (e) { console.log(`SBR ${sp} ${d}: ERR ${e.message}`); }
}
