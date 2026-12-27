// One-off: Fanatics JAX-DAL boost prices Dec 27. Delete after.
const K=process.env.ODDS_API_KEY,B='https://api.the-odds-api.com/v4/sports/americanfootball_nfl';
const ev=await (await fetch(`${B}/events?apiKey=${K}`)).json();const g=ev.find(g=>/Jaguars/.test(g.away_team)&&/Cowboys/.test(g.home_team));
const r=await fetch(`${B}/events/${g.id}/odds?apiKey=${K}&markets=player_anytime_td,player_pass_tds,player_reception_yds,player_reception_yds_alternate&bookmakers=draftkings,fanduel,pinnacle,betmgm,williamhill_us,betrivers,fanatics,hardrockbet,espnbet,novig&oddsFormat=american`);const j=await r.json();
console.log('XX',g.commence_time,r.headers.get('x-requests-remaining'),r.headers.get('x-requests-last'));
for(const b of j.bookmakers||[])for(const m of b.markets)for(const o of m.outcomes)if((m.key==='player_anytime_td'&&/Lamb/.test(o.description))||(m.key==='player_pass_tds'&&/Lawrence/.test(o.description))||(/reception/.test(m.key)&&/Parker Washington/.test(o.description)&&o.point>=39&&o.point<=80))console.log('PP',b.key,m.key,o.description,o.name,o.point??'',o.price);
