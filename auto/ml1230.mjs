const K=process.env.ODDS_API_KEY,S='https://api.the-odds-api.com/v4/sports/basketball_nba';
const g=(await(await fetch(`${S}/events?apiKey=${K}`)).json()).find(g=>/Raptors/.test(g.home_team)&&/Wizards/.test(g.away_team));
const r=await fetch(`${S}/events/${g.id}/odds?apiKey=${K}&markets=h2h&bookmakers=draftkings&oddsFormat=american&includeLinks=true`);const j=await r.json();console.log('QQ left',r.headers.get('x-requests-remaining'));for(const o of j.bookmakers[0].markets[0].outcomes)console.log('QQ',o.name,o.price,o.link);
