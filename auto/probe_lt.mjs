const UA = { 'user-agent': 'Mozilla/5.0 (Deep Edge research)', accept: 'application/json' };
const ymd = (d) => d.toISOString().slice(0, 10).replace(/-/g, '');
const now = Date.now();
for (const u of [`https://site.api.espn.com/apis/site/v2/sports/hockey/nhl/scoreboard?dates=${ymd(new Date(now - 5 * 3600e3))}-${ymd(new Date(now + 86400e3))}`,
  `https://site.api.espn.com/apis/site/v2/sports/hockey/nhl/scoreboard?dates=${ymd(new Date(now - 5 * 3600e3))}`,
  `https://site.api.espn.com/apis/site/v2/sports/football/nfl/scoreboard?dates=${ymd(new Date(now - 5 * 3600e3))}-${ymd(new Date(now + 3 * 86400e3))}`,
  `https://site.api.espn.com/apis/site/v2/sports/football/nfl/scoreboard`]) {
  const r = await fetch(u, { headers: UA }); const j = r.ok ? await r.json() : null;
  console.log(r.status, u.slice(60), 'events', j?.events?.length, (j?.events || []).map((e) => `${e.shortName} ${e.date} ${e.status?.type?.state} indoor=${e.competitions?.[0]?.venue?.indoor}`).slice(0, 8).join(' ; '));
}
