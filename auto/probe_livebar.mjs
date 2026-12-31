// Free check (no credits): what ESPN's public scores look like during a game, for the live bars in the app. Reads public data only.
const B = 'https://site.api.espn.com/apis/site/v2/sports/', H = { headers: { origin: 'https://example.github.io' } };
const day = new Date(Date.now() - 5 * 3600e3).toLocaleDateString('en-CA', { timeZone: 'America/New_York' }).replace(/-/g, '');
for (const [lg, q] of [['basketball/nba', ''], ['basketball/mens-college-basketball', '&groups=50&limit=500'], ['basketball/womens-college-basketball', '&groups=50&limit=500'], ['football/nfl', ''], ['football/college-football', '&groups=80&limit=300'], ['hockey/nhl', '']]) {
  const r = await fetch(`${B}${lg}/scoreboard?dates=${day}${q}`, H), t = await r.text(); let j = {}; try { j = JSON.parse(t); } catch (e) { /* shown below */ }
  const E = j.events || [], st = (e) => e.competitions[0].status, by = E.reduce((a, e) => { const k = st(e).type.state; a[k] = (a[k] || 0) + 1; return a; }, {});
  console.log('\nLEAGUE', lg, r.status, 'cors', r.headers.get('access-control-allow-origin'), 'bytes', t.length, JSON.stringify(by));
  const e = E.find((x) => st(x).type.state === 'in') || E.find((x) => st(x).type.state === 'post') || E[0]; if (!e) continue;
  console.log('SB', e.id, e.date, JSON.stringify(st(e)), JSON.stringify(e.competitions[0].competitors.map((c) => [c.homeAway, c.score, c.team.displayName, c.team.shortDisplayName, c.team.location, c.team.name, c.team.abbreviation])));
  const r2 = await fetch(`${B}${lg}/summary?event=${e.id}`, H), t2 = await r2.text(), s = JSON.parse(t2), c = s.header?.competitions?.[0];
  console.log('SUM', r2.status, 'cors', r2.headers.get('access-control-allow-origin'), 'bytes', t2.length, 'cache', r2.headers.get('cache-control'), JSON.stringify(c?.status), JSON.stringify(c?.competitors?.map((x) => [x.homeAway, x.score, x.team?.displayName, x.team?.location, x.team?.name, x.team?.abbreviation])));
  for (const g of (s.boxscore?.players || [])[0]?.statistics || []) console.log('BOX', g.name || g.type, JSON.stringify(g.labels), JSON.stringify(g.athletes?.slice(0, 1).concat(g.athletes?.slice(-1)).map((a) => [a?.athlete?.displayName, a?.didNotPlay, a?.stats])));
}
