// One-off (Dec 20): read-only forecast wind for today's outdoor NFL games. No ledger writes, no alerts.
const UA = { 'user-agent': 'Mozilla/5.0 (Deep Edge research)', accept: 'application/json' };
const J = async (u) => { try { const r = await fetch(u, { headers: UA }); return r.ok ? await r.json() : null; } catch (e) { return null; } };
const sb = await J('https://site.api.espn.com/apis/site/v2/sports/football/nfl/scoreboard');
for (const ev of sb?.events || []) {
  const c = ev.competitions?.[0] || {}; const tm = (s) => (c.competitors || []).find((x) => x.homeAway === s)?.team?.displayName;
  const name = `${tm('away')} @ ${tm('home')} ${ev.date}`;
  if (ev.status?.type?.state !== 'pre') console.log('PEEK', name, 'STATUS', JSON.stringify(ev.status?.type), 'indoor', c.venue?.indoor);
  if (c.venue?.indoor !== false) { console.log('PEEK', name, 'indoor/roof'); continue; }
  const city = c.venue?.address?.city, st = c.venue?.address?.state || '';
  const g = await J(`https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(city)}&count=10&country_code=US`);
  const loc = (g?.results || []).find((r) => !st || (r.admin1 || '').toLowerCase().startsWith(st.toLowerCase().slice(0, 4))) || g?.results?.[0];
  if (!loc) { console.log('PEEK', name, 'no geocode', city); continue; }
  const f = await J(`https://api.open-meteo.com/v1/forecast?latitude=${loc.latitude}&longitude=${loc.longitude}&hourly=wind_speed_10m,wind_gusts_10m,temperature_2m,precipitation&wind_speed_unit=mph&temperature_unit=fahrenheit&timezone=UTC&forecast_days=3`);
  const h = f?.hourly; const k0 = h ? h.time.findIndex((x) => x.slice(0, 13) === ev.date.slice(0, 13)) : -1;
  if (k0 < 0) { console.log('PEEK', name, 'no forecast hour'); continue; }
  const avg = (a) => [0, 1, 2].map((i) => a[k0 + i]).reduce((s, x) => s + x, 0) / 3;
  const ou = c.odds?.[0]; 
  console.log('PEEK', name, city, `wind ${avg(h.wind_speed_10m).toFixed(1)} mph, gusts ${avg(h.wind_gusts_10m).toFixed(1)}, temp ${avg(h.temperature_2m).toFixed(0)}F, precip ${avg(h.precipitation).toFixed(2)}mm/h`, `| total ${ou?.overUnder ?? '?'} (${ou?.provider?.name ?? ''})`);
}
