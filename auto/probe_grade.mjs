// one-off (Dec 18): which Action Network date holds the Dec 17 ET evening games (ids 298304/298309/298310)?
const UA = { 'user-agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36', accept: 'application/json' };
const B = '68,1997,1968,69,1368,75,1969,123,1964,71,79';
for (const d of ['20261216', '20261217', '20261218']) for (const extra of ['', '&division=D1']) {
  const a = await (await fetch(`https://api.actionnetwork.com/web/v2/scoreboard/ncaab?period=game&bookIds=${B}&date=${d}${extra}`, { headers: UA })).json();
  const gs = a.games || [];
  console.log('AN', d, extra || '(none)', 'games', gs.length, 'start range', gs.map((g) => g.start_time).sort()[0], '->', gs.map((g) => g.start_time).sort().pop(),
    'targets', gs.filter((g) => [298304, 298310, 298309, 298299, 298301].includes(g.id)).map((g) => [g.id, g.status, g.start_time]));
}
