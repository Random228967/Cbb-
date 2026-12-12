const K = process.env.ODDS_API_KEY;
const r = await fetch(`https://api.the-odds-api.com/v4/sports/basketball_nba/odds/?apiKey=${K}&regions=us,eu&markets=h2h,spreads,totals&bookmakers=fanduel,pinnacle&oddsFormat=american`);
console.log('BOOST credits', r.headers.get('x-requests-remaining'));
const games = await r.json();
const dec = (o) => (o > 0 ? 1 + o / 100 : 1 + 100 / -o), imp = (o) => 1 / dec(o);
const rows = [];
for (const g of games) {
  if (new Date(g.commence_time) > new Date('2026-12-13T07:00:00Z')) continue;
  const fd = g.bookmakers.find((b) => b.key === 'fanduel'), pn = g.bookmakers.find((b) => b.key === 'pinnacle');
  console.log('BOOST GAME', g.commence_time, g.away_team, '@', g.home_team, fd ? '' : 'no FD', pn ? '' : 'no PIN');
  if (!fd || !pn) continue;
  for (const m of fd.markets) {
    const pm = pn.markets.find((x) => x.key === m.key); if (!pm) continue;
    for (const o of m.outcomes) {
      if (dec(o.price) < 1.5) continue; // -200 or longer
      const po = pm.outcomes.find((x) => x.name === o.name && (m.key === 'h2h' || x.point === o.point));
      const other = pm.outcomes.find((x) => x !== po && (m.key === 'h2h' || (m.key === 'totals' ? x.point === o.point : x.point === -o.point)));
      if (!po || !other) continue;
      const p = imp(po.price) / (imp(po.price) + imp(other.price));
      const bd = 1 + 1.3 * (dec(o.price) - 1);
      rows.push({ g: g.away_team.split(' ').pop() + '@' + g.home_team.split(' ').pop(), t: g.commence_time.slice(11, 16), sel: `${m.key} ${o.name} ${o.point ?? ''}`, fd: o.price, pin: `${po.price}/${other.price}`, p: p.toFixed(3), ev: (p * bd - 1), raw: p * dec(o.price) - 1 });
    }
  }
}
rows.sort((a, b) => b.ev - a.ev);
for (const x of rows.slice(0, 25)) console.log('BOOST', x.t, x.g.padEnd(22), x.sel.padEnd(34), 'FD', x.fd, 'PIN', x.pin, 'p', x.p, 'boostedEV', (100 * x.ev).toFixed(1) + '%', '$' + (10 * x.ev).toFixed(2), 'raw', (100 * x.raw).toFixed(1) + '%');
