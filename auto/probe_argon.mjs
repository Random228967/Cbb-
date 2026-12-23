// Read-only check of which public projection sources ARGON can read (no logins, no bot-check workarounds; robots.txt printed).
const UA={'user-agent':'Mozilla/5.0 (compatible; DeepEdgeResearch/1.0; personal project)'};
const get=async(u,n=500,f)=>{try{const r=await fetch(u,{headers:UA,signal:AbortSignal.timeout(20000)});const t=await r.text();console.log('\n###',r.status,u,r.headers.get('content-type'),t.length,r.url!==u?'-> '+r.url:'');console.log((f?f(t):t.slice(0,n)).replace(/\s+/g,' '));return t;}catch(e){console.log('\n###',u,'ERR',e.message);return '';}};
for(const h of ['https://barttorvik.com','https://www.dimers.com','https://kenpom.com','https://macfax.usu.edu','https://haslametrics.com'])await get(h+'/robots.txt',900);
await get('https://barttorvik.com/2027_team_results.json',900);
await get('https://barttorvik.com/schedule.php?date=20261222',900,(t)=>t.slice(0,500)+' ... '+(t.match(/.{200}T-Rank.{500}/s)||[''])[0]);
await get('https://haslametrics.com/ratings.php',600);
const d=await get('https://www.dimers.com/bet-hub/cbb/schedule',400);
console.log('dimers hints',[...new Set(d.match(/https?:\/\/[^"' ]*api[^"' ]*/g)||[])].slice(0,20),(d.match(/.{100}(predicted|probab).{200}/gi)||[]).slice(0,4));
await get('https://gamma-api.polymarket.com/events?tag_slug=cbb&closed=false&limit=3',1500);
await get('https://gamma-api.polymarket.com/events?tag_slug=ncaa-basketball&closed=false&limit=2',900);
const sb=await (await fetch('https://site.api.espn.com/apis/site/v2/sports/basketball/mens-college-basketball/scoreboard?dates=20261222&groups=50&limit=500')).json();
let n=0,k=0;for(const e of sb.events.slice(0,30)){const r=await fetch(`https://sports.core.api.espn.com/v2/sports/basketball/leagues/mens-college-basketball/events/${e.id}/competitions/${e.id}/predictor`);n++;if(r.ok){k++;if(k<3){const t=await r.text();console.log('\nESPN predictor',e.name,t.slice(0,2500));}}}console.log('espn predictor',k,'of',n);
await get('https://sports.core.api.espn.com/v2/sports/basketball/leagues/mens-college-basketball/seasons/2027/powerindex?limit=2',1200);
