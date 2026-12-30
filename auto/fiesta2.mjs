const K=process.env.ODDS_API_KEY,S='https://api.the-odds-api.com/v4/sports';
const r0=await fetch(`${S}?apiKey=${K}`);const left=+r0.headers.get('x-requests-remaining');console.log('QQ left',left);if(!(left>2635)){console.log('QQ STOP');process.exit(0)}
const g=(await(await fetch(`${S}/americanfootball_ncaaf/events?apiKey=${K}`)).json()).find(g=>/Utah Utes/.test(g.home_team+g.away_team));
const m='h2h,spreads,totals,alternate_spreads,alternate_totals,team_totals,h2h_h1,spreads_h1,totals_h1';
const r=await fetch(`${S}/americanfootball_ncaaf/events/${g.id}/odds?apiKey=${K}&bookmakers=draftkings,pinnacle,fanduel,betmgm,williamhill_us,betrivers,bovada,betonlineag,circasports,fanatics&markets=${m}&oddsFormat=american&includeLinks=true`);const j=await r.json();console.log('QQ left',r.headers.get('x-requests-remaining'));
for(const b of j.bookmakers)for(const x of b.markets)console.log('QJ',JSON.stringify([b.key,x.key,x.outcomes.map(o=>[o.name,o.description||'',o.point??'',o.price,b.key==='draftkings'?o.link:0])]));
