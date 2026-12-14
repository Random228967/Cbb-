// One-off: MNF Steelers @ Jaguars. DK main + alt lines (Odds API) vs Pinnacle no-vig (free guest API, incl. its alt lines), + kickoff weather.
const K = process.env.ODDS_API_KEY;
const imp = (o) => (o < 0 ? -o / (-o + 100) : 100 / (o + 100)), dec = (o) => (o > 0 ? 1 + o / 100 : 1 + 100 / -o);
const PIN = 'https://guest.api.arcadia.pinnacle.com/0.1', PH = { accept: 'application/json', origin: 'https://www.pinnacle.com', referer: 'https://www.pinnacle.com/', 'user-agent': 'Mozilla/5.0' };
const lg = (await (await fetch(`${PIN}/sports/15/leagues?all=false`, { headers: PH })).json()).find((x) => x.name === 'NFL');
const mus = (await (await fetch(`${PIN}/leagues/${lg.id}/matchups`, { headers: PH })).json()).filter((m) => m.type === 'matchup' && !m.parent);
const mu = mus.find((m) => m.participants.some((p) => /Steelers/.test(p.name)) && m.participants.some((p) => /Jaguars/.test(p.name)));
const mk = (await (await fetch(`${PIN}/matchups/${mu.id}/markets/related/straight`, { headers: PH })).json()).filter((m) => m.period === 0);
const home = mu.participants.find((p) => p.alignment === 'home').name;
// Pinnacle fair prob for a spread/total at exact point if posted (main or alt), else nearest + slope
const pinLines = { spreads: [], totals: [] };
for (const m of mk) {
  if (m.type === 'spread') { const h = m.prices.find((p) => p.designation === 'home'), a = m.prices.find((p) => p.designation === 'away'); if (h && a) pinLines.spreads.push({ home: h.points, ph: imp(h.price) / (imp(h.price) + imp(a.price)), alt: m.isAlternate }); }
  if (m.type === 'total') { const o = m.prices.find((p) => p.designation === 'over'), u = m.prices.find((p) => p.designation === 'under'); if (o && u) pinLines.totals.push({ pt: o.points, po: imp(o.price) / (imp(o.price) + imp(u.price)), alt: m.isAlternate }); }
  if (m.type === 'moneyline') { const h = m.prices.find((p) => p.designation === 'home'), a = m.prices.find((p) => p.designation === 'away'); pinLines.ml = { ph: imp(h.price) / (imp(h.price) + imp(a.price)) }; }
}
console.log('Pinnacle main:', JSON.stringify(pinLines.spreads.find((x) => !x.alt)), JSON.stringify(pinLines.totals.find((x) => !x.alt)), JSON.stringify(pinLines.ml), 'alts', pinLines.spreads.length, pinLines.totals.length);
const fair = (kind, name, point) => {
  if (kind === 'h2h') return name === home ? pinLines.ml.ph : 1 - pinLines.ml.ph;
  if (kind === 'spreads') { const hp = name === home ? point : -point; const L = pinLines.spreads.slice().sort((a, b) => Math.abs(a.home - hp) - Math.abs(b.home - hp))[0]; if (!L || Math.abs(L.home - hp) > 3) return null; const p = L.ph + 0.028 * (hp - L.home); return name === home ? p : 1 - p - 0 + (0); }
  const L = pinLines.totals.slice().sort((a, b) => Math.abs(a.pt - point) - Math.abs(b.pt - point))[0]; if (!L || Math.abs(L.pt - point) > 3) return null;
  const po = L.po + 0.022 * (L.pt - point); return name === 'Over' ? po : 1 - po;
};
const ev = await (await fetch(`https://api.the-odds-api.com/v4/sports/americanfootball_nfl/events?apiKey=${K}`)).json();
const g = ev.find((e) => /Steelers/.test(e.away_team + e.home_team) && /Jaguars/.test(e.away_team + e.home_team));
const r = await fetch(`https://api.the-odds-api.com/v4/sports/americanfootball_nfl/events/${g.id}/odds?apiKey=${K}&bookmakers=draftkings&markets=h2h,spreads,totals,alternate_spreads,alternate_totals&oddsFormat=american`);
console.log('credits used', r.headers.get('x-requests-last'), 'left', r.headers.get('x-requests-remaining'));
const dk = (await r.json()).bookmakers.find((b) => b.key === 'draftkings');
const out = [];
for (const m of dk.markets) {
  const kind = m.key.includes('spread') ? 'spreads' : m.key.includes('total') ? 'totals' : 'h2h';
  for (const o of m.outcomes) {
    // spreads: away outcome prob = 1 - P(home covers home line); fix for away names
    let p = fair(kind, o.name, o.point);
    if (kind === 'spreads' && o.name !== home) { const hp = -o.point; const L = pinLines.spreads.slice().sort((a, b) => Math.abs(a.home - hp) - Math.abs(b.home - hp))[0]; p = L && Math.abs(L.home - hp) <= 3 ? 1 - (L.ph + 0.028 * (hp - L.home)) : null; }
    if (p == null || p < 0.3 || p > 0.97) continue;
    out.push({ leg: `${o.name.split(' ').pop()} ${o.point ?? 'ML'} ${o.price > 0 ? '+' : ''}${o.price}`, mk: m.key, p, ev: p * dec(o.price) - 1 });
  }
}
out.sort((a, b) => b.ev - a.ev);
for (const x of out.slice(0, 20)) console.log(`${(100 * x.ev).toFixed(1).padStart(6)}%  fair ${(100 * x.p).toFixed(0)}%  ${x.leg.padEnd(22)} ${x.mk}`);
const w = await (await fetch('https://api.open-meteo.com/v1/forecast?latitude=30.3239&longitude=-81.6373&hourly=wind_speed_10m,wind_gusts_10m,precipitation_probability,temperature_2m&wind_speed_unit=mph&temperature_unit=fahrenheit&timezone=America/New_York&forecast_days=2')).json();
const i = w.hourly.time.indexOf('2026-12-14T20:00');
console.log('JAX 8 PM:', w.hourly.wind_speed_10m[i], 'mph, gusts', w.hourly.wind_gusts_10m[i], ', rain', w.hourly.precipitation_probability[i] + '%,', w.hourly.temperature_2m[i] + 'F');
