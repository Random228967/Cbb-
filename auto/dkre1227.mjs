// One-off: DraftKings recheck for two boosts Dec 27. ~6 credits. Delete after.
const K=process.env.ODDS_API_KEY,A='https://api.the-odds-api.com/v4/sports/',BK='draftkings,fanduel,pinnacle,betmgm,williamhill_us,betrivers,espnbet,fanatics';
for(const [s,h,m] of [['americanfootball_nfl','Dallas Cowboys','h2h,player_receptions'],['basketball_nba','Los Angeles Clippers','spreads,alternate_spreads,totals,alternate_totals']]){
 const ev=await (await fetch(`${A}${s}/events?apiKey=${K}`)).json();const g=ev.find(g=>g.home_team===h&&g.commence_time<'2026-12-28T06');
 const r=await fetch(`${A}${s}/events/${g.id}/odds?apiKey=${K}&markets=${m}&bookmakers=${BK}&oddsFormat=american&includeLinks=true`);const j=await r.json();console.log('QQ left',r.headers.get('x-requests-remaining'));
 for(const b of j.bookmakers)for(const k of b.markets)for(const o of k.outcomes)if(k.key==='h2h'||/Javonte|Parker Wash|Lamb/.test(o.description||'')||(k.key.includes('spreads')&&[8.5,9.5,10.5].includes(Math.abs(o.point)))||(k.key.includes('totals')&&o.point>=219&&o.point<=230))console.log('QQ',b.key,k.key,o.description||'',o.name,o.point??'',o.price,b.key==='draftkings'?o.link||'':'')}
