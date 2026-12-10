const UA = { 'user-agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36', accept: 'text/html' };
for (const q of ['?week=13&season=2024', '?season=2024&week=13', '?date=2024-12-01&week=13', '?week=2024-13', '?seasonYear=2024&week=13']) {
  try {
    const t = await (await fetch(`https://www.sportsbookreview.com/betting-odds/nfl-football/${q}`, { headers: UA })).text();
    const j = JSON.parse(t.match(/<script id="__NEXT_DATA__" type="application\/json">(.*?)<\/script>/s)[1]);
    const rows = (j.props.pageProps.oddsTables || []).flatMap(tb => tb?.oddsTableModel?.gameRows || []);
    const v = rows[0]?.gameView || {};
    console.log('Q', q, rows.length, v.startDate, v.awayTeam?.shortName, v.homeTeam?.shortName, v.awayTeamScore, v.homeTeamScore, JSON.stringify(Object.keys(j.props.pageProps)).slice(0, 300), JSON.stringify(j.query || {}));
  } catch (e) { console.log('Q', q, 'err', e.message); }
}
