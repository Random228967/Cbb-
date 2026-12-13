const PIN = 'https://guest.api.arcadia.pinnacle.com/0.1', H = { 'user-agent': 'Mozilla/5.0 Chrome/124.0', accept: 'application/json', origin: 'https://www.pinnacle.com', referer: 'https://www.pinnacle.com/' };
const mus = await (await fetch(`${PIN}/leagues/1624/matchups`, { headers: H })).json();
const parents = mus.filter((m) => m.type === 'matchup' && new Date(m.startTime) < new Date('2026-12-13T09:00:00Z'));
for (const P of parents) {
  const rel = await (await fetch(`${PIN}/matchups/${P.id}/related`, { headers: H })).json();
  const mk = await (await fetch(`${PIN}/matchups/${P.id}/markets/related/straight`, { headers: H })).json();
  console.log('UFCF', P.startTime, P.participants.map((p) => p.alignment + ':' + p.name).join(' vs '), P.isLive ? 'LIVE' : '');
  for (const m of mk.filter((x) => x.status === 'open' && x.period === 0)) {
    const r = rel.find((x) => x.id === m.matchupId);
    const desc = r && r.special ? r.special.description : m.type;
    const names = r ? Object.fromEntries((r.participants || []).map((p) => [p.id, p.name])) : {};
    console.log('UFCM', desc, '|', m.prices.map((p) => `${names[p.participantId] || p.designation || ''}${p.points != null ? ' ' + p.points : ''} ${p.price}`).join(' | '));
  }
}
