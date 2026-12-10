const H = { accept: 'application/json', 'user-agent': 'Mozilla/5.0' };
const r = await fetch('https://api.elections.kalshi.com/trade-api/v2/events?series_ticker=KXNBAGAME&status=open&with_nested_markets=true&limit=3', { headers: H });
const j = await r.json(); const e = j.events[0];
console.log('EVENT keys', Object.keys(e).join(','));
console.log('EVENT', JSON.stringify({ ...e, markets: undefined }).slice(0, 500));
console.log('MARKET', JSON.stringify(e.markets[0]).slice(0, 1500));
