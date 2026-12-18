// one-off (Dec 18): does SBR list yesterday's NCAAB games (so the AN fallback is skipped)? does AN return finals for yesterday?
const UA = { 'user-agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36', accept: 'text/html' };
for (const d of ['2026-12-17', '2026-12-18']) {
  const r = await fetch(`https://www.sportsbookreview.com/betting-odds/ncaa-basketball/?date=${d}`, { headers: UA });
  const m = (await r.text()).match(/<script id="__NEXT_DATA__" type="application\/json">(.*?)<\/script>/s);
  const rows = m ? (JSON.parse(m[1]).props?.pageProps?.oddsTables || []).flatMap((t) => t?.oddsTableModel?.gameRows || []) : [];
  console.log('SBR', d, r.status, 'games', rows.length, rows.slice(0, 2).map((g) => g.gameView?.gameStatusText));
  const a = await (await fetch(`https://api.actionnetwork.com/web/v2/scoreboard/ncaab?period=game&bookIds=68,1968&date=${d.replace(/-/g, '')}`, { headers: { ...UA, accept: 'application/json' } })).json();
  const st = {}; for (const g of a.games || []) st[g.real_status || g.status] = (st[g.real_status || g.status] || 0) + 1;
  console.log('AN', d, 'games', (a.games || []).length, JSON.stringify(st), (a.games || []).filter((g) => [298304, 298310, 298309].includes(g.id)).map((g) => [g.id, g.status, g.real_status, g.boxscore?.total_home_points, g.boxscore?.total_away_points]));
}
