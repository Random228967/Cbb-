const KEY = process.env.ODDS_API_KEY;
for (const id of ['049474ab261099ef149b8dd94d7668fa', 'f1c980f857dd11d640f972dc5a5f09e3', '2d3557']) {
  const ev = await (await fetch(`https://api.the-odds-api.com/v4/sports/basketball_nba/events?apiKey=${KEY}`)).json(); const g = ev.find((e) => e.id.startsWith(id.slice(0, 8))); if (!g) continue;
  const r = await fetch(`https://api.the-odds-api.com/v4/sports/basketball_nba/events/${g.id}/odds?apiKey=${KEY}&regions=us&bookmakers=draftkings&markets=h2h,spreads,totals&oddsFormat=american`); const j = await r.json();
  for (const m of j.bookmakers?.[0]?.markets || []) console.log('BG', g.away_team, '@', g.home_team, m.key, m.outcomes.map((o) => `${o.name} ${o.point ?? ''} ${o.price}`).join(' | '));
}
