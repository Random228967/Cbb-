// One-off: tonight's NBA DraftKings prices vs Pinnacle no-vig (spreads, totals, moneylines), best legs first.
const K = process.env.ODDS_API_KEY;
const imp = (o) => (o < 0 ? -o / (-o + 100) : 100 / (o + 100)), dec = (o) => (o > 0 ? 1 + o / 100 : 1 + 100 / -o);
const r = await fetch(`https://api.the-odds-api.com/v4/sports/basketball_nba/odds/?apiKey=${K}&markets=h2h,spreads,totals&bookmakers=draftkings,pinnacle&oddsFormat=american`);
console.log('credits used', r.headers.get('x-requests-last'), 'left', r.headers.get('x-requests-remaining'));
const legs = [];
for (const g of await r.json()) {
  if (new Date(g.commence_time) < new Date()) continue;
  const dk = g.bookmakers.find((b) => b.key === 'draftkings'), pn = g.bookmakers.find((b) => b.key === 'pinnacle');
  if (!dk || !pn) { console.log('missing book', g.away_team, g.home_team); continue; }
  for (const m of dk.markets) {
    const pm = pn.markets.find((x) => x.key === m.key); if (!pm) continue;
    const slope = m.key === 'spreads' ? 0.030 : 0.022;
    for (const o of m.outcomes) {
      const po = pm.outcomes.find((x) => x.name === o.name), pother = pm.outcomes.find((x) => x.name !== o.name);
      if (!po || !pother) continue;
      let p = imp(po.price) / (imp(po.price) + imp(pother.price));
      if (m.key === 'spreads') p += slope * (o.point - po.point);
      if (m.key === 'totals') p += slope * (o.name === 'Over' ? po.point - o.point : o.point - po.point);
      legs.push({ g: `${g.away_team} @ ${g.home_team}`, t: g.commence_time.slice(11, 16), leg: `${o.name} ${o.point ?? ''} ${o.price > 0 ? '+' : ''}${o.price}`, mk: m.key, pin: `${po.point ?? ''} ${po.price}`, ev: p * dec(o.price) - 1, p });
    }
  }
}
legs.sort((a, b) => b.ev - a.ev);
for (const l of legs.slice(0, 25)) console.log(`${(100 * l.ev).toFixed(1).padStart(6)}%  ${l.leg.padEnd(32)} ${l.mk.padEnd(8)} ${l.g} ${l.t}Z (Pinnacle ${l.pin}, fair ${(100 * l.p).toFixed(1)}%)`);
