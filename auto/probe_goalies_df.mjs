// One-off probe (Dec 14 2026): DailyFaceoff dated pages + status values. Delete after use.
for (const d of ['2026-12-13', '2026-12-14']) {
  const r = await fetch(`https://www.dailyfaceoff.com/starting-goalies/${d}`, { headers: { 'user-agent': 'Mozilla/5.0 (Deep Edge research)', accept: 'text/html' } });
  const t = await r.text(); const m = t.match(/<script id="__NEXT_DATA__"[^>]*>([\s\S]*?)<\/script>/);
  const data = m ? JSON.parse(m[1])?.props?.pageProps?.data || [] : [];
  console.log('DFO', d, 'HTTP', r.status, 'games', data.length);
  for (const g of data) console.log('  ', g.awayTeamName, g.awayGoalieName, '[' + g.awayNewsStrengthName + ']', '@', g.homeTeamName, g.homeGoalieName, '[' + g.homeNewsStrengthName + ']', g.date || g.gameDate || '');
}
