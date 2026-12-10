const H = { accept: 'application/json', 'user-agent': 'Mozilla/5.0' };
const base = 'https://api.elections.kalshi.com/trade-api/v2';
for (const s of ['KXNBAGAME', 'KXNCAAMBGAME', 'KXNFLGAME', 'KXNHLGAME', 'KXEPLGAME', 'KXNCAAFGAME']) {
  try {
    const r = await fetch(`${base}/events?series_ticker=${s}&status=open&with_nested_markets=true&limit=200`, { headers: H });
    const j = await r.json();
    const ev = j.events || [];
    console.log(`${s}: HTTP ${r.status}, ${ev.length} open events`);
    if (ev[0]) { const e = ev[0]; console.log('  e.g.', e.title, '|', (e.markets || []).map((m) => `${m.yes_sub_title || m.ticker}: bid ${m.yes_bid} ask ${m.yes_ask} vol ${m.volume}`).join(' ; ').slice(0, 300)); }
  } catch (e) { console.log(s, 'ERR', e.message); }
}
