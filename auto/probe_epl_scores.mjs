// One-off research probe (Dec 14 2026): EPL 2026-27 final scores from ESPN's public scoreboard, for the EPL holdout. Delete after use.
const u = 'https://site.api.espn.com/apis/site/v2/sports/soccer/eng.1/scoreboard?dates=20260815-20261214&limit=900';
const j = await (await fetch(u, { headers: { 'user-agent': 'Mozilla/5.0' } })).json();
for (const e of j.events || []) {
  const c = e.competitions?.[0]; if (!c) continue;
  const h = c.competitors.find((x) => x.homeAway === 'home'), a = c.competitors.find((x) => x.homeAway === 'away');
  console.log('EPL|' + JSON.stringify({ d: e.date, st: c.status?.type?.name, h: h.team.displayName, a: a.team.displayName, hs: h.score, as: a.score }));
}
console.log('EPL_N', (j.events || []).length);
