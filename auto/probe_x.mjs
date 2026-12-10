// Live check: Nets game spreads at FanDuel/DraftKings (The Odds API) + Pinnacle
const k = process.env.ODDS_API_KEY;
const r = await fetch(`https://api.the-odds-api.com/v4/sports/basketball_nba/odds/?apiKey=${k}&markets=spreads&bookmakers=draftkings,fanduel&oddsFormat=american&includeLinks=true`);
console.log('PG credits left', r.headers.get('x-requests-remaining'));
for (const g of await r.json()) if (/Nets|Heat/.test(g.home_team)) for (const b of g.bookmakers) for (const m of b.markets)
  console.log('PG', g.away_team, '@', g.home_team, g.commence_time, b.key, JSON.stringify(m.outcomes.map((o) => [o.name, o.point, o.price, o.link ? 'link' : ''])), 'updated', m.last_update);
const H = { 'user-agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36', accept: 'application/json', origin: 'https://www.pinnacle.com', referer: 'https://www.pinnacle.com/' };
const P = 'https://guest.api.arcadia.pinnacle.com/0.1';
const lg = (await (await fetch(`${P}/sports/4/leagues?all=false`, { headers: H })).json()).find((l) => l.name === 'NBA');
const ms = await (await fetch(`${P}/leagues/${lg.id}/matchups`, { headers: H })).json();
const mk = await (await fetch(`${P}/leagues/${lg.id}/markets/straight`, { headers: H })).json();
for (const m of ms.filter((m) => !m.parent && m.participants?.some((p) => /Nets|Heat/.test(p.name)))) {
  const sp = mk.filter((x) => x.matchupId === m.id && x.type === 'spread' && x.period === 0 && !x.isAlternate);
  console.log('PG pinnacle', m.participants.map((p) => p.alignment + ':' + p.name).join(' / '), m.startTime, JSON.stringify(sp.map((x) => x.prices.map((p) => [p.designation, p.points, p.price]))));
}
