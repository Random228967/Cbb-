// Diagnostic: candidate free odds sources for basketball/hockey.
const H = { 'user-agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36', accept: 'application/json' };
const tests = {
  an_ncaab: 'https://api.actionnetwork.com/web/v2/scoreboard/ncaab?period=game&bookIds=15,30,76,75,123,69,68,972,71,247&date=20261217',
  an_nba: 'https://api.actionnetwork.com/web/v2/scoreboard/nba?period=game&bookIds=15,30,76,75,123,69,68,972,71,247&date=20261217',
  espn_ncaab: 'https://site.api.espn.com/apis/site/v2/sports/basketball/mens-college-basketball/scoreboard?dates=20261217&groups=50&limit=200',
};
for (const [k, u] of Object.entries(tests)) {
  try { const r = await fetch(u, { headers: H }); const t = await r.text(); let info = '';
    try { const j = JSON.parse(t); const g = j.games || j.events || []; info = `games ${g.length}`;
      if (g[0]) { info += ' keys ' + Object.keys(g[0]).slice(0, 25).join(','); const m = g[0].markets; if (m) { const b = Object.keys(m); info += ` | market books ${b.length}: ${b.slice(0, 12)}`; const f = m[b[0]]; info += ' | ' + JSON.stringify(f).slice(0, 500); } } } catch (e) { info = t.slice(0, 150); }
    console.log(`SRC ${k}: HTTP ${r.status} ${info}`); } catch (e) { console.log(`SRC ${k}: ERR ${e.message}`); }
}
