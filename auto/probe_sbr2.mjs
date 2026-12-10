const UA = { 'user-agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36', accept: 'text/html' };
for (const [s, d] of [['nfl-football', '2025-01-05'], ['college-football', '2024-11-30'], ['nfl-football', '2024-12-01']]) {
  const t = await (await fetch(`https://www.sportsbookreview.com/betting-odds/${s}/?date=${d}`, { headers: UA })).text();
  const j = JSON.parse(t.match(/<script id="__NEXT_DATA__" type="application\/json">(.*?)<\/script>/s)[1]);
  const rows = (j.props.pageProps.oddsTables || []).flatMap(tb => tb?.oddsTableModel?.gameRows || []);
  console.log(s, d, rows.length);
  for (const g of rows.slice(0, 4)) { const v = g.gameView; console.log(' ', v.startDate, v.awayTeam?.shortName, v.homeTeam?.shortName, v.awayTeamScore, v.homeTeamScore, v.gameStatusText, JSON.stringify(Object.keys(v))); }
}
const e = await (await fetch('https://site.api.espn.com/apis/site/v2/sports/football/nfl/scoreboard?dates=20250105')).json();
console.log('espn nfl', e.events?.length, e.events?.[0]?.name, e.events?.[0]?.competitions?.[0]?.competitors?.map(c => c.score).join('-'));
