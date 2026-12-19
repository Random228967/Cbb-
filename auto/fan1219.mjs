// Dec 19: Fanatics + Pinnacle CFB Saturday lines for the 20% Saturday CFB boost. ~3 credits.
const KEY = process.env.ODDS_API_KEY;
const r = await fetch(`https://api.the-odds-api.com/v4/sports/americanfootball_ncaaf/odds?apiKey=${KEY}&regions=us,eu&markets=h2h,spreads,totals&oddsFormat=american&bookmakers=fanatics,pinnacle&includeLinks=true&commenceTimeFrom=2026-12-19T15:00:00Z&commenceTimeTo=2026-12-20T06:00:00Z`);
const j = await r.json();
const ip = (a) => a > 0 ? 100 / (a + 100) : -a / (-a + 100);
const dec = (a) => a > 0 ? 1 + a / 100 : 1 + 100 / -a;
console.log('left', r.headers.get('x-requests-remaining'), 'games', j.length);
for (const g of j) {
  const nm = g.away_team + ' @ ' + g.home_team;
  console.log('GAME', nm, g.commence_time);
  const fb = g.bookmakers.find((b) => b.key === 'fanatics'), pn = g.bookmakers.find((b) => b.key === 'pinnacle');
  if (!fb || !pn) continue;
  for (const m of fb.markets) {
    const pm = pn.markets.find((x) => x.key === m.key); if (!pm) continue;
    for (const o of m.outcomes) {
      if (o.price < -200) continue;
      const po = pm.outcomes.find((x) => x.name === o.name && (o.point == null || x.point === o.point));
      if (!po) continue;
      const tot = pm.outcomes.reduce((s, x) => s + ip(x.price), 0), fair = ip(po.price) / tot;
      const ev = fair * (dec(o.price) - 1) * 1.2 - (1 - fair);
      console.log('LEG', JSON.stringify([nm, m.key, o.name, o.point ?? null, o.price, +fair.toFixed(3), +(ev * 100).toFixed(1)]));
    }
  }
}
