// One-off research probe (Dec 14 2026): EPL 2026-27 final scores from ESPN's public scoreboard, for the EPL holdout. Delete after use.
const seen = new Set(); let n = 0;
for (let t = Date.parse('2026-08-15'); t < Date.parse('2026-12-15'); t += 864e5) {
  const a = new Date(t).toISOString().slice(0, 10).replace(/-/g, ''), b = new Date(t + 6 * 864e5).toISOString().slice(0, 10).replace(/-/g, '');
  const r = await fetch(`https://site.api.espn.com/apis/site/v2/sports/soccer/eng.1/scoreboard?dates=${a}&limit=50`, { headers: { 'user-agent': 'Mozilla/5.0' } });
  if (!r.ok) { console.log('HTTP', r.status, a, (await r.text()).slice(0, 150)); continue; }
  const j = await r.json();
  for (const e of j.events || []) {
    if (seen.has(e.id)) continue; seen.add(e.id);
    const c = e.competitions?.[0]; if (!c) continue;
    const h = c.competitors.find((x) => x.homeAway === 'home'), w = c.competitors.find((x) => x.homeAway === 'away');
    console.log('EPL|' + JSON.stringify({ d: e.date, st: c.status?.type?.name, h: h.team.displayName, a: w.team.displayName, hs: h.score, as: w.score })); n++;
  }
  await new Promise((z) => setTimeout(z, 250));
}
console.log('EPL_N', n);
