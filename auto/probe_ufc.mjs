const PIN = 'https://guest.api.arcadia.pinnacle.com/0.1', H = { 'user-agent': 'Mozilla/5.0 Chrome/124.0', accept: 'application/json', origin: 'https://www.pinnacle.com', referer: 'https://www.pinnacle.com/' };
const mus = await (await fetch(`${PIN}/leagues/1624/matchups`, { headers: H })).json();
const sp = mus.filter((m) => m.type === 'special' && new Date(m.startTime) < new Date('2026-12-13T09:00:00Z'));
const out = [];
await Promise.all(sp.map(async (m) => {
  try {
    const mk = await (await fetch(`${PIN}/matchups/${m.id}/markets/straight`, { headers: H })).json();
    const names = Object.fromEntries(m.participants.map((p) => [p.id, p.name]));
    for (const x of mk.filter((x) => x.status === 'open')) out.push(`UFCS ${m.startTime.slice(11, 16)} ${m.special.description} | ${x.prices.map((p) => `${names[p.participantId] || p.designation} ${p.price}`).join(' | ')}`);
  } catch (e) { out.push('UFCS err ' + m.special?.description); }
}));
for (const l of out.sort()) console.log(l);
