const H = { 'user-agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36', accept: 'application/json', origin: 'https://www.pinnacle.com', referer: 'https://www.pinnacle.com/' };
const P = 'https://guest.api.arcadia.pinnacle.com/0.1';
const lg = (await (await fetch(`${P}/sports/4/leagues?all=false`, { headers: H })).json()).find((l) => l.name === 'NBA');
const ms = await (await fetch(`${P}/leagues/${lg.id}/matchups`, { headers: H })).json();
const all = await (await fetch(`${P}/leagues/${lg.id}/markets/straight`, { headers: H })).json();
const game = ms.find((m) => !m.parent && m.participants?.some((p) => /Celtics/.test(p.name)) && m.participants?.some((p) => /Spurs/.test(p.name)));
const out = { pin: [], dk: [], other: [] };
for (const m of ms.filter((m) => m.special && (m.parent?.id === game.id || m.parentId === game.id))) {
  const ids = Object.fromEntries((m.participants || []).map((p) => [p.id, p.name]));
  for (const x of all.filter((x) => x.matchupId === m.id && !x.isAlternate)) out.pin.push([m.special.description, x.prices.map((p) => [ids[p.participantId], p.points, p.price])]);
}
const k = process.env.ODDS_API_KEY;
const ev = (await (await fetch(`https://api.the-odds-api.com/v4/sports/basketball_nba/events?apiKey=${k}`)).json()).find((e) => /Celtics/.test(e.home_team + e.away_team) && /Spurs/.test(e.home_team + e.away_team));
const mk = 'player_points,player_rebounds,player_assists,player_threes,player_points_rebounds_assists,player_points_alternate,player_rebounds_alternate,player_assists_alternate,player_threes_alternate,player_points_rebounds_assists_alternate';
const r = await fetch(`https://api.the-odds-api.com/v4/sports/basketball_nba/events/${ev.id}/odds?apiKey=${k}&regions=us&markets=${mk}&bookmakers=draftkings,fanduel,betmgm,betrivers&oddsFormat=american`);
out.credits = r.headers.get('x-requests-remaining');
const j = await r.json();
for (const b of j.bookmakers || []) for (const m of b.markets) for (const o of m.outcomes) (b.key === 'draftkings' ? out.dk : out.other).push([b.key, m.key, o.description, o.name, o.point, o.price]);
const s = JSON.stringify(out);
for (let i = 0; i < s.length; i += 900) console.log('PGD' + String(i / 900).padStart(4, '0') + ' ' + s.slice(i, i + 900));
