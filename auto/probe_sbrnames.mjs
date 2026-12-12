const UA = { 'user-agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36', accept: 'text/html' };
for (const d of ['2026-12-12', '2026-12-13']) {
  const t = await (await fetch(`https://www.sportsbookreview.com/betting-odds/ncaa-basketball/?date=${d}`, { headers: UA })).text();
  const j = JSON.parse(t.match(/<script id="__NEXT_DATA__" type="application\/json">(.*?)<\/script>/s)[1]);
  for (const g of j.props.pageProps.oddsTables.flatMap((x) => x.oddsTableModel.gameRows)) {
    const v = g.gameView, f = (x) => [x?.fullName, x?.name, x?.shortName, x?.displayName, x?.nickname].join('|');
    console.log('SBRN', v.startDate, f(v.awayTeam), '@', f(v.homeTeam));
  }
}
