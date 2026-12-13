const H = { 'x-api-key': process.env.FANTASYPROS_API_KEY, accept: 'application/json' };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const j = await (await fetch('https://api.fantasypros.com/public/v2/json/nba/2026/projections?type=daily', { headers: H })).json();
console.log('FP2 keys', Object.keys(j).join(','));
console.log('FP2 player0', JSON.stringify(j.player[0]).slice(0, 1500));
await sleep(1500);
const n = await (await fetch('https://api.fantasypros.com/public/v2/json/nba/news?limit=2', { headers: H })).json();
console.log('FP2 news0', JSON.stringify(n.items[0]).slice(0, 800));
await sleep(1500);
for (const d of ['2026-11-25', '2026-12-05', '2026-12-12']) {
  const h = await (await fetch(`https://api.fantasypros.com/public/v2/json/nba/2026/projections?type=daily&date=${d}`, { headers: H })).json();
  console.log('FP2 hist', d, 'count', h.count, 'last_updated', h.last_updated, new Date(h.last_updated_ts * 1000).toISOString());
  await sleep(1500);
}
