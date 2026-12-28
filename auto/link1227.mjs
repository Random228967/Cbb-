const K=process.env.ODDS_API_KEY,B='https://api.the-odds-api.com/v4/sports/americanfootball_nfl';
const g=(await (await fetch(`${B}/events?apiKey=${K}`)).json()).find(g=>g.home_team==='Dallas Cowboys'&&g.commence_time<'2026-12-28T06');
const r=await fetch(`${B}/events/${g.id}/odds?apiKey=${K}&markets=player_receptions,player_rush_yds,player_reception_yds&regions=us&oddsFormat=american&includeLinks=true`);const j=await r.json();console.log('QQ left',r.headers.get('x-requests-remaining'));
for(const b of j.bookmakers)for(const m of b.markets)console.log('QJ',JSON.stringify([b.key,m.key,m.outcomes.map(o=>[o.description,o.name,o.point,o.price,b.key==='draftkings'?o.link:0])]));
