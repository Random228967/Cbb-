const K=process.env.ODDS_API_KEY,B='https://api.the-odds-api.com/v4/sports/americanfootball_nfl';
const g=(await (await fetch(`${B}/events?apiKey=${K}`)).json()).find(g=>g.home_team==='Dallas Cowboys'&&g.commence_time<'2026-12-28T06');
const r=await fetch(`${B}/events/${g.id}/odds?apiKey=${K}&markets=player_receptions,player_rush_yds&bookmakers=draftkings&oddsFormat=american&includeLinks=true`);const j=await r.json();console.log('QQ left',r.headers.get('x-requests-remaining'));
for(const m of j.bookmakers[0].markets)for(const o of m.outcomes)if(/Spann|Strange|Goodson/.test(o.description))console.log('QQ',o.description,o.name,o.point,o.price,o.link);
