const H = { 'user-agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36', accept: 'application/json', origin: 'https://www.pinnacle.com', referer: 'https://www.pinnacle.com/' };
const P = 'https://guest.api.arcadia.pinnacle.com/0.1';
const sports = await (await fetch(`${P}/sports`, { headers: H })).json();
const box = sports.find((s) => /boxing/i.test(s.name));
const lgs = await (await fetch(`${P}/sports/${box.id}/leagues?all=false`, { headers: H })).json();
for (const lg of lgs) {
  const ms = await (await fetch(`${P}/leagues/${lg.id}/matchups`, { headers: H })).json();
  const rel = ms.filter((m) => /Fury|Joshua/.test(JSON.stringify(m.participants || []) + (m.special?.description || '')));
  if (!rel.length) continue;
  const mk = await (await fetch(`${P}/leagues/${lg.id}/markets/straight`, { headers: H })).json();
  for (const m of rel) {
    const ids = Object.fromEntries((m.participants || []).map((p) => [p.id, p.name]));
    const xs = mk.filter((x) => x.matchupId === m.id && !x.isAlternate && x.type === 'moneyline');
    console.log('PG', m.special?.description || 'ML', '|', m.startTime, '|', JSON.stringify(xs.map((x) => x.prices.map((p) => [ids[p.participantId] || p.designation, p.price]))));
  }
}
const k = process.env.ODDS_API_KEY;
const r = await fetch(`https://api.the-odds-api.com/v4/sports/boxing_boxing/odds/?apiKey=${k}&regions=us,eu&markets=h2h&bookmakers=draftkings,fanduel,betmgm,pinnacle&oddsFormat=american`);
for (const g of await r.json()) if (/Fury/.test(g.home_team + g.away_team) && /Joshua/.test(g.home_team + g.away_team)) for (const b of g.bookmakers) console.log('PG', b.key, JSON.stringify(b.markets[0].outcomes.map((o) => [o.name, o.price])));
