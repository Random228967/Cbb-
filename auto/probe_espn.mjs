for (const [lg, path] of [['NBA', 'nba'], ['NCAAB', 'mens-college-basketball']]) {
  const j = await (await fetch(`https://site.api.espn.com/apis/site/v2/sports/basketball/${path}/scoreboard?dates=20261211&limit=500${lg === 'NCAAB' ? '&groups=50' : ''}`)).json();
  const evs = j.events || []; console.log('ESPNP', lg, 'events', evs.length, 'completed', evs.filter((e) => e.competitions[0].status.type.completed).length);
  const e = evs[0], c = e.competitions[0];
  for (const t of c.competitors) console.log('ESPNP', t.homeAway, t.team.displayName, t.score, JSON.stringify((t.linescores || []).map((x) => x.value ?? x.displayValue)));
}
