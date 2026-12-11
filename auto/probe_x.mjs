const H = { 'user-agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36', accept: 'application/json', origin: 'https://www.pinnacle.com', referer: 'https://www.pinnacle.com/' };
const P = 'https://guest.api.arcadia.pinnacle.com/0.1';
const lg = (await (await fetch(`${P}/sports/4/leagues?all=false`, { headers: H })).json()).find((l) => l.name === 'NBA');
const ms = await (await fetch(`${P}/leagues/${lg.id}/matchups`, { headers: H })).json();
const props = ms.filter((m) => /Tatum|Wembanyama/.test(JSON.stringify(m.special || m.participants || '')));
console.log('PG pinnacle props found', props.length);
for (const m of props) {
  const mk = await (await fetch(`${P}/matchups/${m.id}/markets/related/straight`, { headers: H })).json().catch(() => []);
  const ids = Object.fromEntries((m.participants || []).map((p) => [p.id, p.name]));
  console.log('PG', m.special?.description, JSON.stringify((mk || []).filter((x) => x.matchupId === m.id).map((x) => x.prices.map((p) => [ids[p.participantId], p.points, p.price]))));
}
const k = process.env.ODDS_API_KEY;
const ev = (await (await fetch(`https://api.the-odds-api.com/v4/sports/basketball_nba/events?apiKey=${k}`)).json()).find((e) => /Celtics/.test(e.home_team + e.away_team) && /Spurs/.test(e.home_team + e.away_team));
const r = await fetch(`https://api.the-odds-api.com/v4/sports/basketball_nba/events/${ev.id}/odds?apiKey=${k}&regions=us&markets=player_points,player_points_alternate&bookmakers=draftkings,fanduel,betmgm,betrivers&oddsFormat=american`);
console.log('PG credits left', r.headers.get('x-requests-remaining'));
const j = await r.json();
for (const b of j.bookmakers || []) for (const m of b.markets) { const o = m.outcomes.filter((x) => /Tatum|Wembanyama/.test(x.description)); if (o.length) console.log('PG', b.key, m.key, JSON.stringify(o.map((x) => [x.description.split(' ').pop(), x.name, x.point, x.price]))); }
