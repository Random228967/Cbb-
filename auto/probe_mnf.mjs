// One-off: MNF Steelers @ Jaguars, DK main + alt lines vs Pinnacle no-vig, plus kickoff wind (Open-Meteo).
const K = process.env.ODDS_API_KEY;
const imp = (o) => (o < 0 ? -o / (-o + 100) : 100 / (o + 100)), dec = (o) => (o > 0 ? 1 + o / 100 : 1 + 100 / -o);
const ev = await (await fetch(`https://api.the-odds-api.com/v4/sports/americanfootball_nfl/events?apiKey=${K}`)).json();
const g = ev.find((e) => /Steelers/.test(e.away_team + e.home_team) && /Jaguars/.test(e.away_team + e.home_team));
console.log('game', g.away_team, '@', g.home_team, g.commence_time);
const r = await fetch(`https://api.the-odds-api.com/v4/sports/americanfootball_nfl/events/${g.id}/odds?apiKey=${K}&bookmakers=draftkings,pinnacle&markets=h2h,spreads,totals,alternate_spreads,alternate_totals&oddsFormat=american`);
console.log('credits used', r.headers.get('x-requests-last'), 'left', r.headers.get('x-requests-remaining'));
const j = await r.json(), B = Object.fromEntries(j.bookmakers.map((b) => [b.key, b]));
const pin = B.pinnacle, dk = B.draftkings;
const pm = (k) => pin.markets.find((m) => m.key === k);
const fairAt = (kind, name, point) => { // Pinnacle no-vig at Pinnacle's main line, shifted to `point` (NFL: ~2.8%/pt spread near 3/7 handled loosely, totals ~2.2%/pt)
  const m = pm(kind === 'spreads' ? 'spreads' : 'totals'); if (!m) return null;
  const o = m.outcomes.find((x) => x.name === name), q = m.outcomes.find((x) => x.name !== name); if (!o || !q) return null;
  const p = imp(o.price) / (imp(o.price) + imp(q.price));
  const slope = kind === 'spreads' ? 0.028 : 0.022, d = kind === 'spreads' ? point - o.point : (name === 'Over' ? o.point - point : point - o.point);
  return Math.min(0.97, Math.max(0.03, p + slope * d));
};
console.log('Pinnacle:', pin.markets.filter((m) => ['h2h', 'spreads', 'totals'].includes(m.key)).map((m) => m.key + ' ' + m.outcomes.map((o) => `${o.name} ${o.point ?? ''} ${o.price}`).join(' / ')).join(' | '));
const out = [];
for (const m of dk.markets) {
  const kind = m.key.includes('spread') ? 'spreads' : m.key.includes('total') ? 'totals' : 'h2h';
  for (const o of m.outcomes) {
    let p;
    if (kind === 'h2h') { const h = pm('h2h'); if (!h) continue; const a = h.outcomes.find((x) => x.name === o.name), b = h.outcomes.find((x) => x.name !== o.name); p = imp(a.price) / (imp(a.price) + imp(b.price)); }
    else p = fairAt(kind, o.name, o.point);
    if (p == null) continue;
    out.push({ leg: `${o.name} ${o.point ?? 'ML'} ${o.price > 0 ? '+' : ''}${o.price}`, mk: m.key, p, ev: p * dec(o.price) - 1 });
  }
}
out.sort((a, b) => b.ev - a.ev);
for (const x of out.filter((x) => x.p > 0.3).slice(0, 18)) console.log(`${(100 * x.ev).toFixed(1).padStart(6)}%  fair ${(100 * x.p).toFixed(0)}%  ${x.leg.padEnd(28)} ${x.mk}`);
const w = await (await fetch('https://api.open-meteo.com/v1/forecast?latitude=30.3239&longitude=-81.6373&hourly=wind_speed_10m,wind_gusts_10m,precipitation_probability,temperature_2m&wind_speed_unit=mph&temperature_unit=fahrenheit&timezone=America/New_York&forecast_days=2')).json();
const i = w.hourly.time.findIndex((t) => t.startsWith(g.commence_time.slice(0, 10)) && t.endsWith('20:00')) ;
console.log('JAX weather 8 PM:', w.hourly.wind_speed_10m[i], 'mph wind, gusts', w.hourly.wind_gusts_10m[i], ', rain', w.hourly.precipitation_probability[i] + '%,', w.hourly.temperature_2m[i] + 'F');
