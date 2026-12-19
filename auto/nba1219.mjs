// Dec 19: DK NBA game lines vs Pinnacle no-vig, for the DK 25% SGPx token. ~3 credits.
const KEY = process.env.ODDS_API_KEY;
const r = await fetch(`https://api.the-odds-api.com/v4/sports/basketball_nba/odds?apiKey=${KEY}&regions=us,eu&markets=h2h,spreads,totals&oddsFormat=american&bookmakers=draftkings,pinnacle&includeLinks=true&commenceTimeTo=2026-12-20T09:00:00Z`);
const j = await r.json();
const ip = (a) => a > 0 ? 100 / (a + 100) : -a / (-a + 100);
const dec = (a) => a > 0 ? 1 + a / 100 : 1 + 100 / -a;
console.log('games', j.length, 'left', r.headers.get('x-requests-remaining'));
for (const g of j) {
  const dk = g.bookmakers.find((b) => b.key === 'draftkings'), pn = g.bookmakers.find((b) => b.key === 'pinnacle');
  if (!dk || !pn) { console.log('MISS', g.away_team, g.home_team); continue; }
  for (const m of dk.markets) {
    const pm = pn.markets.find((x) => x.key === m.key); if (!pm) continue;
    for (const o of m.outcomes) {
      const po = pm.outcomes.find((x) => x.name === o.name && (o.point == null || x.point === o.point));
      if (!po) continue;
      const tot = pm.outcomes.reduce((s, x) => s + ip(x.price), 0), fair = ip(po.price) / tot;
      console.log('LEG ' + JSON.stringify([g.commence_time.slice(11, 16), `${g.away_team}@${g.home_team}`, m.key, o.name, o.point ?? null, o.price, +(fair).toFixed(4), +((fair * dec(o.price) - 1) * 100).toFixed(1), o.link || m.link || null]));
    }
  }
}
