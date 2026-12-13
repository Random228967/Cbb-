const PIN = 'https://guest.api.arcadia.pinnacle.com/0.1', H = { 'user-agent': 'Mozilla/5.0 Chrome/124.0', accept: 'application/json', origin: 'https://www.pinnacle.com', referer: 'https://www.pinnacle.com/' };
const lgs = await (await fetch(`${PIN}/sports/22/leagues?all=false`, { headers: H })).json();
console.log('UFC leagues', lgs.map((l) => l.id + ':' + l.name).join(', '));
const lg = lgs.find((x) => /^UFC$/i.test(x.name)) || lgs.find((x) => /UFC/.test(x.name));
const mus = await (await fetch(`${PIN}/leagues/${lg.id}/matchups`, { headers: H })).json();
const mk = await (await fetch(`${PIN}/leagues/${lg.id}/markets/straight`, { headers: H })).json();
const byId = new Map(mus.map((m) => [m.id, m]));
const soon = mus.filter((m) => new Date(m.startTime) < new Date('2026-12-13T09:00:00Z'));
for (const m of soon) {
  const parts = m.participants.map((p) => `${p.alignment || p.id}:${p.name}`).join(' / ');
  const prices = mk.filter((x) => x.matchupId === m.id && x.status === 'open').map((x) => `${x.type}${x.points != null ? '' : ''} ${x.prices.map((p) => `${p.designation || p.participantId}${p.points != null ? ' ' + p.points : ''} ${p.price}`).join(' ')}`).join(' ;; ');
  console.log('UFC', m.startTime, m.type, m.parentId || '', m.special?.description || '', '|', parts, m.isLive ? 'LIVE' : '', '|', prices);
}
