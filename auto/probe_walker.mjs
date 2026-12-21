// one-off: Kenneth Walker props (Pinnacle free + Odds API DK/FD), delete after
const HDR={'user-agent':'Mozilla/5.0','accept':'application/json',origin:'https://www.pinnacle.com',referer:'https://www.pinnacle.com/'};
const API='https://guest.api.arcadia.pinnacle.com/0.1';
const j=async(u,h)=>{const r=await fetch(u,{headers:h||{}});console.log('rem',r.headers.get('x-requests-remaining'));return r.json();};
const M=await j(`${API}/leagues/889/matchups`,HDR), S=await j(`${API}/leagues/889/markets/straight`,HDR);
const sp=M.filter(m=>m.type==='special'&&/walker/i.test(m.special?.description||''));
for(const m of sp){const nm=Object.fromEntries((m.participants||[]).map(x=>[x.id,x.name]));for(const k of S.filter(k=>k.matchupId===m.id))console.log('PIN',m.special.description,m.units,k.isAlternate,k.prices.map(p=>`${nm[p.participantId]} ${p.points??''} ${p.price}`).join(' / '));}
const K=process.env.ODDS_API_KEY; const ev=await j(`https://api.the-odds-api.com/v4/sports/americanfootball_nfl/events?apiKey=${K}`);
const e=ev.find(e=>/Chiefs/.test(e.home_team)&&/Patriots/.test(e.away_team)); console.log(e&&e.commence_time);
if(e){const o=await j(`https://api.the-odds-api.com/v4/sports/americanfootball_nfl/events/${e.id}/odds?apiKey=${K}&regions=us&bookmakers=draftkings,fanduel,fanatics,betmgm,caesars&markets=player_rush_yds,player_reception_yds,player_rush_reception_yds,player_rush_reception_yds_alternate,player_rush_yds_alternate&oddsFormat=american`);
for(const b of o.bookmakers||[])for(const mk of b.markets)for(const x of mk.outcomes)if(/Walker/.test(x.description))console.log('OA',b.key,mk.key,x.name,x.point,x.price);}
