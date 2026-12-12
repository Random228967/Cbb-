const H = { 'user-agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36', accept: 'application/json', origin: 'https://www.pinnacle.com', referer: 'https://www.pinnacle.com/' };
const P = 'https://guest.api.arcadia.pinnacle.com/0.1';
const lgs = await (await fetch(`${P}/sports/4/leagues?all=false`, { headers: H })).json();
console.log('PG leagues', JSON.stringify(lgs.filter((l) => /NCAA|College/i.test(l.name)).map((l) => [l.id, l.name, l.matchupCount])));
for (const lg of lgs.filter((l) => /NCAA/i.test(l.name))) {
  const ms = await (await fetch(`${P}/leagues/${lg.id}/matchups`, { headers: H })).json();
  const games = ms.filter((m) => !m.parent && m.participants?.length === 2 && m.type === 'matchup');
  const hit = games.filter((m) => /Wagner|Wofford|Maine|High Point|LIU|Tarleton|Manhattan|Lowell|Delaware State|South Dakota|Gardner|New Hampshire/i.test(m.participants.map((p) => p.name).join(' ')));
  console.log('PG', lg.name, 'games', games.length, '| sample hits', JSON.stringify(hit.slice(0, 12).map((m) => m.participants.map((p) => p.name).join(' v ') + ' @' + m.startTime.slice(5, 16))));
}
