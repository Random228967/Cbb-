// Free check: which college/NBA games Pinnacle has posted, by ET date, and how many have prices; plus ESPN's Monday D1 slate size.
const PIN = 'https://guest.api.arcadia.pinnacle.com/0.1', H = { accept: 'application/json', origin: 'https://www.pinnacle.com', referer: 'https://www.pinnacle.com/', 'user-agent': 'Mozilla/5.0' };
const et = (t) => new Date(t).toLocaleString('en-US', { timeZone: 'America/New_York', month: 'short', day: 'numeric' });
const lgs = await (await fetch(`${PIN}/sports/4/leagues?all=false`, { headers: H })).json();
for (const name of ['NCAA', 'NBA']) {
  const lg = lgs.find((x) => x.name === name); if (!lg) { console.log('no league', name); continue; }
  const ms = (await (await fetch(`${PIN}/leagues/${lg.id}/matchups`, { headers: H })).json()).filter((m) => m.type === 'matchup' && !m.parent);
  const mk = await (await fetch(`${PIN}/leagues/${lg.id}/markets/straight`, { headers: H })).json();
  const priced = new Set(mk.filter((m) => m.period === 0).map((m) => m.matchupId));
  const by = {}; for (const m of ms) { const d = et(m.startTime); by[d] = by[d] || [0, 0]; by[d][0]++; if (priced.has(m.id)) by[d][1]++; }
  console.log(name, 'posted games by ET date [games, with prices]:', JSON.stringify(by));
}
const j = await (await fetch('https://site.api.espn.com/apis/site/v2/sports/basketball/mens-college-basketball/scoreboard?dates=20261214&groups=50&limit=300')).json();
console.log('ESPN Monday D1 games:', (j.events || []).length);
