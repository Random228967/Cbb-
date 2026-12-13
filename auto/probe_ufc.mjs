const PIN = 'https://guest.api.arcadia.pinnacle.com/0.1', H = { 'user-agent': 'Mozilla/5.0 Chrome/124.0', accept: 'application/json', origin: 'https://www.pinnacle.com', referer: 'https://www.pinnacle.com/' };
const mus = await (await fetch(`${PIN}/leagues/1624/matchups`, { headers: H })).json();
const all = await (await fetch(`${PIN}/leagues/1624/markets/straight`, { headers: H })).json();
const out = [];
for (const m of mus.filter((m) => m.type === 'special')) {
  const names = Object.fromEntries(m.participants.map((p) => [p.id, p.name]));
  for (const x of all.filter((x) => x.matchupId === m.id)) out.push(`UFCS ${m.startTime.slice(11, 16)} ${m.special.description} | ${x.prices.map((p) => `${names[p.participantId] || p.designation} ${p.price}`).join(' | ')} | lim ${x.limits?.[0]?.amount}`);
}
for (const l of out.sort()) console.log(l);
