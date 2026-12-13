const PIN = 'https://guest.api.arcadia.pinnacle.com/0.1', H = { 'user-agent': 'Mozilla/5.0 Chrome/124.0', accept: 'application/json', origin: 'https://www.pinnacle.com', referer: 'https://www.pinnacle.com/' };
const mus = await (await fetch(`${PIN}/leagues/1624/matchups`, { headers: H })).json();
const sp = mus.filter((m) => m.type === 'special');
const s0 = sp[0];
for (const u of [`/matchups/${s0.id}/markets/straight`, `/matchups/${s0.id}/markets/related/straight`, `/matchups/${s0.parentId}/markets/related/straight`, `/leagues/1624/markets/straight`]) {
  const r = await fetch(PIN + u, { headers: H }); const t = await r.text();
  console.log('UFCD', u, r.status, t.length, t.slice(0, 300).replace(/\n/g, ' '));
}
const all = await (await fetch(`${PIN}/leagues/1624/markets/straight`, { headers: H })).json();
const ids = new Set(sp.map((m) => m.id));
console.log('UFCD special markets in league feed', all.filter((x) => ids.has(x.matchupId)).length, 'of', all.length);
const rel = await (await fetch(`${PIN}/matchups/${s0.parentId}/markets/related/straight`, { headers: H })).json();
console.log('UFCD related types', JSON.stringify(rel.map((x) => [x.matchupId, x.type, x.period, x.status])).slice(0, 600));
