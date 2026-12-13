// One-off: final ESPN scores for the old CBB test picks left open when those tests were stopped on Dec 12. Prints results; no writes.
const days = ['20261211', '20261212', '20261213'];
const norm = (s) => String(s || '').toLowerCase().replace(/[^a-z0-9 ]/g, '').replace(/\bstate\b/g, 'st').replace(/\s+/g, ' ').trim();
const games = [];
for (const d of days) {
  const j = await (await fetch(`https://site.api.espn.com/apis/site/v2/sports/basketball/mens-college-basketball/scoreboard?dates=${d}&groups=50&limit=500`)).json();
  for (const e of j.events || []) {
    const c = e.competitions?.[0]; if (!c) continue;
    const h = c.competitors.find((x) => x.homeAway === 'home'), a = c.competitors.find((x) => x.homeAway === 'away');
    games.push({ start: e.date, done: !!c.status?.type?.completed, home: h.team.displayName, away: a.team.displayName, hs: Number(h.score), as: Number(a.score) });
  }
}
console.log('espn games', games.length, 'completed', games.filter((g) => g.done).length);
console.log('GAMES_JSON ' + JSON.stringify(games.filter((g) => g.done)));
