const J = async (u, h = {}) => { const r = await fetch(u, { headers: { 'user-agent': 'Mozilla/5.0 (Deep Edge research)', accept: 'application/json', ...h } }); const t = await r.text(); let j = null; try { j = JSON.parse(t); } catch {} return [r.status, j, t]; };
const C = 'https://sports.core.api.espn.com/v2/sports/hockey/leagues/nhl/events/', seen = {};
for (const d of ['20231114', '20240116', '20241112', '20250114', '20250311', '20251111', '20260113', '20260310', '20261110', '20261229']) {
  const [, sb] = await J(`https://site.api.espn.com/apis/site/v2/sports/hockey/nhl/scoreboard?dates=${d}`); const id = sb?.events?.[0]?.id; if (!id) { console.log('RES', d, 'no event'); continue; }
  const [s, o] = await J(`${C}${id}/competitions/${id}/odds?limit=50`); const pv = (o?.items || []).map((x) => [x.provider?.id, x.provider?.name]); console.log('RES', d, id, s, JSON.stringify(pv));
  for (const p of new Set([...pv.map((x) => x[0]), '100', '58', '41', '59'])) { const [q, pb] = await J(`${C}${id}/competitions/${id}/odds/${p}/propBets?limit=1000`); if (!pb?.count) { console.log('RES   ', p, q, pb?.count ?? 'none'); continue; }
    const T = {}; for (const x of pb.items) T[x.type?.name] = (T[x.type?.name] || 0) + 1; console.log('RES   ', p, q, 'count', pb.count, JSON.stringify(T).slice(0, 700)); const g = pb.items.filter((x) => /shots? on goal/i.test(x.type?.name || '')); if (g[0] && !seen[p + d.slice(0, 4)]) { seen[p + d.slice(0, 4)] = 1; console.log('RES SAMPLE', JSON.stringify(g.slice(0, 4)).slice(0, 2600)); } }
}
const [ks, k] = await J('https://api.elections.kalshi.com/trade-api/v2/series?category=Sports'); console.log('RES kalshi', ks, JSON.stringify((k?.series || []).filter((x) => /NHL/i.test(x.ticker + x.title)).map((x) => [x.ticker, x.title])).slice(0, 2500));
