// One-off research probe (Dec 14 2026): archived FORECAST wind at NFL kickoffs (Open-Meteo historical-forecast + previous-runs APIs). Delete after use.
import fs from 'fs';
const G = JSON.parse(fs.readFileSync('auto/wind_games.json', 'utf8'));
const J = async (u) => { for (let i = 0; i < 3; i++) { try { const r = await fetch(u, { signal: AbortSignal.timeout(45000) }); if (r.ok) return await r.json(); console.log('HTTP', r.status, u.slice(0, 120), (await r.text()).slice(0, 200)); } catch (e) { console.log('ERR', e.message); } await new Promise((z) => setTimeout(z, 3000 * (i + 1))); } return null; };
const byCity = {}; for (const g of G) { if (!g.s) continue; const y = Number(g.t.slice(0, 4)), m = Number(g.t.slice(5, 7)); const season = m >= 7 ? y : y - 1; (byCity[g.c + '|' + g.s + '|' + season] ||= []).push(g); }
const geoCache = new Map();
for (const [k, list] of Object.entries(byCity)) {
  const [city, st] = k.split('|');
  if (!geoCache.has(city + st)) geoCache.set(city + st, await J(`https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(city)}&count=10&country_code=US`));
  const geo = geoCache.get(city + st);
  const loc = (geo?.results || []).find((r) => !st || (r.admin1 || '').toLowerCase().startsWith(String(st).toLowerCase().slice(0, 4))) || (geo?.results || [])[0];
  if (!loc) { console.log('NOGEO', k); continue; }
  const days = list.map((g) => g.t.slice(0, 10)).sort(), a = days[0], b = days[days.length - 1];
  const hf = await J(`https://historical-forecast-api.open-meteo.com/v1/forecast?latitude=${loc.latitude}&longitude=${loc.longitude}&start_date=${a}&end_date=${b}&hourly=wind_speed_10m,wind_gusts_10m&wind_speed_unit=mph&timezone=UTC`);
  const pr = b < '2024-01-01' ? null : await J(`https://previous-runs-api.open-meteo.com/v1/forecast?latitude=${loc.latitude}&longitude=${loc.longitude}&start_date=${a < '2024-01-01' ? '2024-01-01' : a}&end_date=${b}&hourly=wind_speed_10m_previous_day1,wind_speed_10m_previous_day2&wind_speed_unit=mph&timezone=UTC`);
  const idx = (o) => { const m = new Map(); (o?.hourly?.time || []).forEach((t, i) => m.set(t, i)); return m; };
  const hi = idx(hf), pi = idx(pr);
  for (const g of list) {
    const h = g.t.slice(0, 13) + ':00', i = hi.get(h), j = pi.get(h);
    console.log('WIND|' + JSON.stringify({ id: g.id, f0: i != null ? hf.hourly.wind_speed_10m[i] : null, g0: i != null ? hf.hourly.wind_gusts_10m[i] : null,
      p1: j != null ? pr.hourly.wind_speed_10m_previous_day1[j] : null, p2: j != null ? pr.hourly.wind_speed_10m_previous_day2[j] : null }));
  }
  await new Promise((z) => setTimeout(z, 300));
}
console.log('WIND_DONE');
