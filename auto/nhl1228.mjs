// One-off: anytime goalscorer prices, Golden Knights at Wild. Delete after.
const K=process.env.ODDS_API_KEY,S='https://api.the-odds-api.com/v4/sports';
const r0=await fetch(`${S}?apiKey=${K}`);const left=+r0.headers.get('x-requests-remaining');console.log('QQ left',left);
if(!(left>3012)){console.log('QQ STOP');process.exit(0)}
const g=(await (await fetch(`${S}/icehockey_nhl/events?apiKey=${K}`)).json()).filter(g=>/Minnesota/.test(g.home_team)&&/Vegas/.test(g.away_team))[0];console.log('QQ',g?.id,g?.commence_time);
const r=await fetch(`${S}/icehockey_nhl/events/${g.id}/odds?apiKey=${K}&regions=us,us2,eu&markets=player_goal_scorer_anytime,player_goals,h2h,totals&oddsFormat=american&includeLinks=true`);const j=await r.json();console.log('QQ left',r.headers.get('x-requests-remaining'));
for(const b of j.bookmakers||[])for(const m of b.markets)console.log('QJ',JSON.stringify([b.key,m.key,m.last_update,m.outcomes.map(o=>[o.description||'',o.name,o.point??'',o.price,b.key==='fanduel'?o.link:0])]));
