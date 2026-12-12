const PIN = 'https://guest.api.arcadia.pinnacle.com/0.1';
const H = { 'user-agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36', accept: 'application/json', origin: 'https://www.pinnacle.com', referer: 'https://www.pinnacle.com/' };
const lgs = await (await fetch(`${PIN}/sports/4/leagues?all=false`, { headers: H })).json();
const lg = lgs.find((x) => x.name === 'NCAA');
const mus = await (await fetch(`${PIN}/leagues/${lg.id}/matchups`, { headers: H })).json();
const out = mus.filter((m) => m.type === 'matchup' && !m.parentId).map((m) => `${m.startTime.slice(5, 16)} ${m.participants.find((p) => p.alignment === 'away')?.name} @ ${m.participants.find((p) => p.alignment === 'home')?.name}${m.isLive ? ' LIVE' : ''}`);
console.log('PINNCAA', out.length); for (const x of out.sort()) console.log('PINNCAA', x);
