// One-off: recheck three FanDuel alternate spreads. ~3 credits. Delete after.
const K=process.env.ODDS_API_KEY,B='https://api.the-odds-api.com/v4/sports/basketball_nba';
const ev=await (await fetch(`${B}/events?apiKey=${K}`)).json();
for(const [t,p] of [['Utah Jazz',4.5],['San Antonio Spurs',5.5],['Los Angeles Lakers',6.5]]){const g=ev.find(g=>(g.home_team===t||g.away_team===t)&&g.commence_time<'2026-12-28T06');
 const r=await fetch(`${B}/events/${g.id}/odds?apiKey=${K}&markets=alternate_spreads&bookmakers=fanduel,draftkings,betmgm,williamhill_us,espnbet&oddsFormat=american&includeLinks=true`);const j=await r.json();
 for(const b of j.bookmakers)for(const m of b.markets)for(const o of m.outcomes)if((o.name===t&&o.point===p)||(o.name!==t&&o.point===-p))console.log('QQ',b.key,m.last_update,o.name,o.point,o.price,b.key==='fanduel'?o.link:'');console.log('QQ left',r.headers.get('x-requests-remaining'))}
