// One-off: bowl moneylines. Delete after.
const K=process.env.ODDS_API_KEY,S='https://api.the-odds-api.com/v4/sports';
const r0=await fetch(`${S}?apiKey=${K}`);const left=+r0.headers.get('x-requests-remaining');console.log('QQ left',left);
if(!(left>2610)){console.log('QQ STOP');process.exit(0)}
const r=await fetch(`${S}/americanfootball_ncaaf/odds?apiKey=${K}&regions=us,eu&markets=h2h&oddsFormat=american`);const j=await r.json();console.log('QQ left',r.headers.get('x-requests-remaining'));
for(const g of j)if(/Auburn|Kentucky Wild|Utah Utes/.test(g.home_team+g.away_team)){console.log('QQ',g.away_team,'@',g.home_team,g.commence_time);for(const b of g.bookmakers)for(const m of b.markets)if(m.key==='h2h')console.log('QQ',b.key,b.last_update.slice(11,16),m.outcomes.map(o=>o.name.split(' ')[0]+' '+o.price).join(' / '))}
const n=await(await fetch(`${S}/basketball_nba/events?apiKey=${K}`)).json();for(const g of n)console.log('QQ NBA',g.commence_time,g.away_team,'@',g.home_team);
