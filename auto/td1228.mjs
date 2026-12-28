// One-off: anytime touchdown prices, Giants at Lions. Delete after.
const K=process.env.ODDS_API_KEY,S='https://api.the-odds-api.com/v4/sports';
const r0=await fetch(`${S}?apiKey=${K}`);const left=+r0.headers.get('x-requests-remaining');console.log('QQ left',left);
if(!(left>3008)){console.log('QQ STOP');process.exit(0)}
const g=(await (await fetch(`${S}/americanfootball_nfl/events?apiKey=${K}`)).json()).find(g=>/Lions/.test(g.home_team)&&/Giants/.test(g.away_team));console.log('QQ',g?.id,g?.commence_time);
const r=await fetch(`${S}/americanfootball_nfl/events/${g.id}/odds?apiKey=${K}&regions=us,eu&markets=player_anytime_td,spreads,totals&oddsFormat=american`);const j=await r.json();console.log('QQ left',r.headers.get('x-requests-remaining'));
for(const b of j.bookmakers||[])for(const m of b.markets){if(m.key!=='player_anytime_td'){if(/pinnacle|draftkings|fanduel/.test(b.key))console.log('QQ',b.key,m.key,JSON.stringify(m.outcomes.map(o=>[o.name,o.point,o.price])));continue}
for(const o of m.outcomes)if(/Skattebo|Gibbs/.test(o.description))console.log('QQ',b.key,m.last_update,o.description,o.name,o.price)}
