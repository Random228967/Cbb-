// One-off (Dec 28, user request): NBA moneylines for a promo check. Never bets.
const K=process.env.ODDS_API_KEY,S='https://api.the-odds-api.com/v4/sports';
const r0=await fetch(`${S}?apiKey=${K}`);const left=+r0.headers.get('x-requests-remaining');console.log('QQ left',left);
if(!(left>3010)){console.log('QQ STOP');process.exit(0)}
const r=await fetch(`${S}/basketball_nba/odds?apiKey=${K}&regions=us,eu&markets=h2h&oddsFormat=american&includeLinks=true`);const j=await r.json();console.log('QQ left',r.headers.get('x-requests-remaining'),new Date().toISOString());
for(const g of j){for(const b of g.bookmakers)for(const m of b.markets)if(m.key==='h2h')console.log('QJ',JSON.stringify([g.commence_time,g.away_team,g.home_team,b.key,m.last_update,m.outcomes.map(o=>[o.name,o.price,b.key==='fanduel'?(o.link||m.link||b.link):0])]));}
