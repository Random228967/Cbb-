const K = process.env.ODDS_API_KEY;
const ev = await (await fetch(`https://api.the-odds-api.com/v4/sports/americanfootball_nfl/events?apiKey=${K}`)).json();
const g = ev.find((e) => /Steelers/.test(e.away_team + e.home_team) && /Jaguars/.test(e.away_team + e.home_team));
const r = await fetch(`https://api.the-odds-api.com/v4/sports/americanfootball_nfl/events/${g.id}/odds?apiKey=${K}&bookmakers=draftkings&markets=h2h,spreads,totals,alternate_spreads,alternate_totals&oddsFormat=american`);
console.log('credits used', r.headers.get('x-requests-last'), 'left', r.headers.get('x-requests-remaining'));
console.log('DKJSON ' + JSON.stringify((await r.json()).bookmakers[0].markets));
const w = await (await fetch('https://api.open-meteo.com/v1/forecast?latitude=30.3239&longitude=-81.6373&hourly=wind_speed_10m,wind_gusts_10m,precipitation_probability,temperature_2m&wind_speed_unit=mph&temperature_unit=fahrenheit&timezone=America/New_York&forecast_days=2')).json();
const i = w.hourly.time.indexOf('2026-12-14T20:00');
console.log('JAX 8 PM:', w.hourly.wind_speed_10m[i], 'mph, gusts', w.hourly.wind_gusts_10m[i], ', rain', w.hourly.precipitation_probability[i] + '%,', w.hourly.temperature_2m[i] + 'F');
