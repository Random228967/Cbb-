// Dec 22: legs for the user's DK 50% NBA SGP(x) boost. Odds API, ~6 credits a game + 3. One-off.
import { ODDS_API_KEY as K } from './odds_switch.mjs';
const B='https://api.the-odds-api.com/v4/sports/basketball_nba',BK='draftkings,fanduel,pinnacle,betmgm,williamhill_us,betrivers,espnbet,fanatics,hardrockbet,ballybet';const J=async u=>{const r=await fetch(u);return [await r.json(),r.headers.get('x-requests-remaining'),r.headers.get('x-requests-last')]};
const [G,l0,c0]=await J(`${B}/odds/?apiKey=${K}&markets=h2h,spreads,totals&bookmakers=${BK}&oddsFormat=american`);console.log('XX main',G.length,l0,c0);
const now=Date.now(),T=G.filter(g=>Date.parse(g.commence_time)>now+20*60e3&&Date.parse(g.commence_time)<now+14*3600e3);const out=[];
for(const g of T){const [e,l,c]=await J(`${B}/events/${g.id}/odds?apiKey=${K}&markets=player_points,player_rebounds,player_assists,player_threes,alternate_spreads,alternate_totals&bookmakers=${BK}&oddsFormat=american&includeLinks=true`);console.log('XX',g.away_team,'@',g.home_team,g.commence_time,'left',l,'cost',c);
 const m={};for(const src of [g,e])for(const b of src.bookmakers||[])for(const k of b.markets)for(const o of k.outcomes){const mk=k.key.replace('alternate_','');const kk=[mk,o.description||'',mk==='spreads'?o.name:'',o.point??'',mk==='totals'||mk.startsWith('player')?o.name:mk==='h2h'?o.name:''].join('|');(m[kk]||={})[b.key]=[o.price,o.link||null]}
 out.push({g:`${g.away_team} @ ${g.home_team}`,h:g.home_team,a:g.away_team,t:g.commence_time,m})}
const z=(await import('node:zlib')).gzipSync(JSON.stringify(out)).toString('base64');for(let i=0;i<z.length;i+=8000)console.log('ZZ'+String(i/8000).padStart(4,'0')+z.slice(i,i+8000));
const inj=await (await fetch('https://site.api.espn.com/apis/site/v2/sports/basketball/nba/injuries')).json();for(const t of inj.injuries||[])for(const p of t.injuries||[])console.log('II',t.displayName,'|',p.athlete?.displayName,'|',p.status,'|',(p.shortComment||'').slice(0,110));
