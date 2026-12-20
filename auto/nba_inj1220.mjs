// Dec 20: ESPN injury lists for every NBA game today (read-only).
const sb = await (await fetch('https://site.api.espn.com/apis/site/v2/sports/basketball/nba/scoreboard?dates=20261220')).json();
for (const g of sb.events || []) {
  console.log('GAME ' + g.name + ' ' + g.date);
  try {
    const s = await (await fetch(`https://site.api.espn.com/apis/site/v2/sports/basketball/nba/summary?event=${g.id}`)).json();
    for (const t of s.injuries || []) for (const i of t.injuries || []) console.log('INJ ' + JSON.stringify([t.team.displayName, i.athlete.displayName, i.status, (i.details && i.details.type) || i.shortComment || '']));
  } catch (e) { console.log('err', e.message); }
}
