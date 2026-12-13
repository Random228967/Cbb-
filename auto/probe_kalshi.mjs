// Read-only snapshot: Kalshi NBA / college basketball game prices vs Pinnacle no-vig (free). No trading.
const K = 'https://api.elections.kalshi.com/trade-api/v2';
const PIN = 'https://guest.api.arcadia.pinnacle.com/0.1', PH = { accept: 'application/json', origin: 'https://www.pinnacle.com', referer: 'https://www.pinnacle.com/', 'user-agent': 'Mozilla/5.0' };
const j = async (u, h = {}) => { try { const r = await fetch(u, { headers: h }); console.log('GET', u.slice(0, 90), r.status); return r.ok ? await r.json() : null; } catch (e) { console.log('ERR', u, e.message); return null; } };
const imp = (o) => (o < 0 ? -o / (-o + 100) : 100 / (o + 100));
const norm = (s) => String(s || '').toLowerCase().replace(/[^a-z ]/g, '').trim();
for (const [series, pinName] of [['KXNBAGAME', 'NBA'], ['KXNCAAMBGAME', 'NCAA']]) {
  const mk = await j(`${K}/markets?series_ticker=${series}&status=open&limit=500`);
  const ms = mk?.markets || [];
  console.log(`\n${series}: ${ms.length} open markets; sample:`, JSON.stringify(ms[0] || {}).slice(0, 700));
  const lgs = await j(`${PIN}/sports/4/leagues?all=false`, PH); const lg = (lgs || []).find((x) => x.name === pinName); if (!lg) continue;
  const [mus, mks] = await Promise.all([j(`${PIN}/leagues/${lg.id}/matchups`, PH), j(`${PIN}/leagues/${lg.id}/markets/straight`, PH)]);
  const fair = new Map();
  for (const m of mus || []) {
    if (m.type !== 'matchup' || m.parentId || m.isLive) continue;
    const k = (mks || []).find((x) => x.matchupId === m.id && x.type === 'moneyline' && x.period === 0 && !x.isAlternate);
    if (!k) continue; const pr = Object.fromEntries(k.prices.map((p) => [p.designation, p.price]));
    const ph = imp(pr.home) / (imp(pr.home) + imp(pr.away));
    for (const p of m.participants) fair.set(norm(p.name), { p: p.alignment === 'home' ? ph : 1 - ph, start: m.startTime });
  }
  let n = 0, diffs = [], spreads = [];
  for (const x of ms) {
    const team = norm(x.yes_sub_title || x.subtitle || x.title);
    let hit = null; for (const [k, v] of fair) if (k && team && (k === team || k.startsWith(team) || team.startsWith(k) || k.split(' ').pop() === team.split(' ').pop())) { hit = v; break; }
    const bid = Number(x.yes_bid ?? x.yes_bid_dollars * 100), ask = Number(x.yes_ask ?? x.yes_ask_dollars * 100);
    if (!hit || !(ask > 0)) continue;
    const mid = (bid + ask) / 200; n++; diffs.push(mid - hit.p); spreads.push((ask - bid) / 100);
    // cost to buy YES at the ask incl. Kalshi taker fee 0.07*p*(1-p)
    const pa = ask / 100, fee = 0.07 * pa * (1 - pa), ev = hit.p / (pa + fee) - 1;
    if (n <= 40) console.log(`${(x.yes_sub_title || x.title).slice(0, 28).padEnd(28)} kalshi bid/ask ${bid}/${ask}  pinnacle fair ${(100 * hit.p).toFixed(1)}  EV buying yes ${(100 * ev).toFixed(1)}%`);
  }
  const mean = (a) => a.reduce((s, v) => s + v, 0) / Math.max(a.length, 1);
  console.log(`${series}: matched ${n}; mean(kalshi mid - pinnacle fair) ${(100 * mean(diffs)).toFixed(2)} pts; mean |diff| ${(100 * mean(diffs.map(Math.abs))).toFixed(2)} pts; mean bid-ask ${(100 * mean(spreads)).toFixed(1)} cents`);
}
