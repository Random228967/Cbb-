const H = { 'user-agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36', accept: 'application/json', origin: 'https://www.actionnetwork.com', referer: 'https://www.actionnetwork.com/' };
for (const q of ['period=game&date=20261217', 'period=game&bookIds=15,30,76,75,123,69,68,972,71,247&date=20261217', 'period=game&bookIds=15,30,76,75,123,69,68,972,71,247&date=20261216']) {
  const r = await fetch('https://api.actionnetwork.com/web/v2/scoreboard/ncaab?' + q, { headers: H }); const j = await r.json(); const g = j.games || [];
  console.log('SRC', q.slice(0, 60), 'HTTP', r.status, 'games', g.length, 'withMarkets', g.filter((x) => Object.keys(x.markets || {}).length).length, 'rules', JSON.stringify(j.market_rules || '').slice(0, 100));
  const w = g.find((x) => Object.keys(x.markets || {}).length); if (w) { const k = Object.keys(w.markets); console.log('SRC books', k.join(',')); console.log('SRC m', JSON.stringify(w.markets[k[0]]).slice(0, 1100)); break; }
}
