// One-off: Fanatics links for two legs. 1-2 credits. Delete after.
const K=process.env.ODDS_API_KEY,B='https://api.the-odds-api.com/v4/sports/americanfootball_nfl';
const g=(await (await fetch(`${B}/events?apiKey=${K}`)).json()).find(g=>g.home_team==='Dallas Cowboys'&&g.commence_time<'2026-12-28T06');
const r=await fetch(`${B}/events/${g.id}/odds?apiKey=${K}&markets=h2h,player_receptions,player_receptions_alternate,alternate_team_totals&bookmakers=fanatics&oddsFormat=american&includeLinks=true`);const j=await r.json();console.log('QQ left',r.headers.get('x-requests-remaining'));
for(const b of j.bookmakers||[])for(const m of b.markets)for(const o of m.outcomes)if(o.name==='Jacksonville Jaguars'||(m.key.includes('recep')&&/Javonte|Parker W/.test(o.description))||(o.description==='Dallas Cowboys'&&[28.5,30.5].includes(o.point)&&o.name==='Under'))console.log('QQ',JSON.stringify([m.key,o.description,o.name,o.point,o.price,o.link]));
