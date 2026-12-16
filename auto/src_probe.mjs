const H = { 'user-agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36', accept: 'application/json' };
const r = await fetch('https://api.actionnetwork.com/web/v2/scoreboard/ncaab?period=game&bookIds=15,30,76,75,123,69,68,972,71,247&date=20261217', { headers: H });
const j = await r.json(); console.log('SRC top', Object.keys(j).join(','));
const g = j.games || []; console.log('SRC games', g.length);
if (g[0]) { console.log('SRC gkeys', Object.keys(g[0]).join(','));
  console.log('SRC teams', g[0].teams?.map((t) => t.full_name + '/' + t.id).join(' | '), 'home', g[0].home_team_id, 'away', g[0].away_team_id, 'start', g[0].start_time, 'status', g[0].status);
  const m = g[0].markets || {}; console.log('SRC mbooks', Object.keys(m).join(','));
  const b = Object.keys(m)[0]; if (b) console.log('SRC m0', JSON.stringify(m[b]).slice(0, 900)); }
