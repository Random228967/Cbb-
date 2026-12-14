// one-off (Dec 14): does SportsbookReview serve FIRST-HALF lines (history by date) and half scores? Delete after use.
const UA = { 'user-agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36', accept: 'text/html' };
const paths = ['pointspread/1st-half/', 'totals/1st-half/', 'money-line/1st-half/', ''];
for (const sp of ['ncaa-basketball', 'nba-basketball']) for (const p of paths) {
  const u = `https://www.sportsbookreview.com/betting-odds/${sp}/${p}?date=2026-12-10`;
  try {
    const r = await fetch(u, { headers: UA }); const t = await r.text();
    const m = t.match(/<script id="__NEXT_DATA__" type="application\/json">(.*?)<\/script>/s);
    const rows = m ? (JSON.parse(m[1]).props?.pageProps?.oddsTables || []).flatMap((x) => x?.oddsTableModel?.gameRows || []) : [];
    console.log(u, r.status, 'rows', rows.length);
    if (rows[0]) {
      console.log('  gameView keys:', Object.keys(rows[0].gameView || {}).join(','));
      const v = rows[0].oddsViews?.find((o) => o); console.log('  oddsView sample:', JSON.stringify(v).slice(0, 600));
      if (!p) console.log('  gameView sample:', JSON.stringify(rows[0].gameView).slice(0, 900));
    }
  } catch (e) { console.log(u, 'ERR', e.message); }
  await new Promise((s) => setTimeout(s, 1500));
}
