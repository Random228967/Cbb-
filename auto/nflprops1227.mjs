// One-off: NFL yardage props for a DraftKings parlay leg Dec 27. ~3 credits a game. Delete after.
const K=process.env.ODDS_API_KEY,B='https://api.the-odds-api.com/v4/sports/americanfootball_nfl',BK='draftkings,fanduel,pinnacle,betmgm,williamhill_us,betrivers,espnbet,fanatics,hardrockbet,ballybet';
const ev=await (await fetch(`${B}/events?apiKey=${K}`)).json();let left=9999;
for(const g of ev.filter(g=>Date.parse(g.commence_time)>Date.now()+15*60e3&&Date.parse(g.commence_time)<Date.parse('2026-12-28T06:00:00Z')&&!/Browns|Patriots/.test(g.away_team))){
 if(left<3060)break;const r=await fetch(`${B}/events/${g.id}/odds?apiKey=${K}&markets=player_reception_yds,player_rush_yds,player_pass_yds&bookmakers=${BK}&oddsFormat=american&includeLinks=true`);const j=await r.json();left=Number(r.headers.get('x-requests-remaining'));console.log('XX',g.away_team,'@',g.home_team,'left',left,'cost',r.headers.get('x-requests-last'));
 for(const b of j.bookmakers||[])for(const m of b.markets)for(const o of m.outcomes)console.log('PP'+JSON.stringify([`${g.away_team} @ ${g.home_team}`,g.commence_time,m.key,o.description,o.point,o.name,b.key,o.price,b.key==='draftkings'?o.link||null:null]));}
