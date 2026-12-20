// Dec 20: standalone check for Allen Graves Under 9.5 pts (Rockets @ Raptors 3:40 PM ET): current prices + injury/inactive status. Read-only, ~2 credits.
const KEY = process.env.ODDS_API_KEY;
const EV = process.env.ARGS || '';
const j = await (await fetch(`https://api.the-odds-api.com/v4/sports/basketball_nba/events/${EV}/odds?apiKey=${KEY}&regions=us,us2&markets=player_points&oddsFormat=american`)).json();
for (const B of j.bookmakers || []) for (const m of B.markets || []) for (const o of m.outcomes || []) if (/Graves/i.test(o.description)) console.log('PRICE ' + JSON.stringify([B.key, o.name, o.point, o.price]));
try {
  const sb = await (await fetch('https://site.api.espn.com/apis/site/v2/sports/basketball/nba/scoreboard?dates=20261220')).json();
  const g = (sb.events || []).find((e) => /Toronto|Raptors/.test(e.name));
  console.log('GAME', g ? g.name + ' ' + g.status.type.description : 'not found');
  if (g) {
    const s = await (await fetch(`https://site.api.espn.com/apis/site/v2/sports/basketball/nba/summary?event=${g.id}`)).json();
    for (const t of s.injuries || []) for (const i of t.injuries || []) console.log('INJ ' + JSON.stringify([t.team.displayName, i.athlete.displayName, i.status, (i.details && i.details.type) || i.shortComment || '']));
    for (const t of (s.boxscore && s.boxscore.players) || []) for (const st of t.statistics || []) for (const a of st.athletes || []) if (/Graves|Battle|Poeltl|Shead/.test(a.athlete.displayName)) console.log('BOX ' + JSON.stringify([t.team.displayName, a.athlete.displayName, a.starter, a.didNotPlay, a.reason || '']));
  }
} catch (e) { console.log('espn error', e.message); }
