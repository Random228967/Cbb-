const K = process.env.FANTASYPROS_API_KEY;
console.log('FP key present', !!K, K ? K.length : 0);
const H = { 'x-api-key': K, accept: 'application/json' };
const tryGet = async (label, url) => {
  try {
    const r = await fetch(url, { headers: H }); const t = await r.text();
    let j = null; try { j = JSON.parse(t); } catch (e) {}
    const arr = j && (j.players || j.items || j.articles || j.games || j.data);
    console.log('FP', label, r.status, 'len', t.length, Array.isArray(arr) ? `items ${arr.length}` : '', '|', t.slice(0, 260).replace(/\s+/g, ' '));
    return j;
  } catch (e) { console.log('FP', label, 'ERR', e.message); }
};
for (const base of ['https://api.fantasypros.com/public/v2/json', 'https://api.fantasypros.com/v2/json']) {
  await tryGet(`${base} nba/news`, `${base}/nba/news?limit=3`);
}
const B = 'https://api.fantasypros.com/public/v2/json';
await tryGet('nba injury news', `${B}/nba/news?category=injury&limit=5`);
await tryGet('nba projections today daily', `${B}/nba/2026/projections?type=daily`);
await tryGet('nba projections 2026-11-20 daily', `${B}/nba/2026/projections?type=daily&date=2026-11-20`);
await tryGet('nba projections 2025-01-15 daily', `${B}/nba/2025/projections?type=daily&date=2025-01-15`);
await tryGet('nba players', `${B}/nba/players`);
await tryGet('nfl projections 2026 wk14', `${B}/nfl/2026/projections?week=14&position=QB`);
await tryGet('nfl player-points 2025', `${B}/nfl/2025/player-points?start=1&end=2&position=QB`);
await tryGet('nfl injury news', `${B}/nfl/news?category=injury&limit=5`);
await tryGet('nba articles date', `${B}/nba/articles?date=2026-12-12`);
