const UA = { 'user-agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36', accept: 'text/html' };
for (const [sp, d, ids] of [['ncaa-basketball', '2026-12-10', [389992, 389705, 391375, 383748]], ['nba-basketball', '2026-12-10', [396507, 396508]], ['ncaa-basketball', '2026-12-09', []]]) {
  const t = await (await fetch(`https://www.sportsbookreview.com/betting-odds/${sp}/?date=${d}`, { headers: UA })).text();
  const rows = (JSON.parse(t.match(/<script id="__NEXT_DATA__" type="application\/json">(.*?)<\/script>/s)[1]).props.pageProps.oddsTables || []).flatMap((x) => x?.oddsTableModel?.gameRows || []);
  console.log('PG', sp, d, 'rows', rows.length);
  for (const g of rows) { const v = g.gameView; if (!ids.length || ids.includes(v.gameId)) console.log('PG  ', v.gameId, v.awayTeam?.shortName, v.awayTeamScore, '@', v.homeTeam?.shortName, v.homeTeamScore, JSON.stringify(v.gameStatusText), JSON.stringify(v.gameStatus), Object.keys(v).filter(k=>/status|score|final|period/i.test(k)).join(',')); if (!ids.length) break; }
}
