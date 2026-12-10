// Probe Pinnacle's public guest feed (the JSON its own website loads). Read-only test.
const UA={'user-agent':'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36','accept':'application/json','origin':'https://www.pinnacle.com','referer':'https://www.pinnacle.com/'};
const BASE='https://guest.api.arcadia.pinnacle.com/0.1';
async function get(u,h={}){try{const r=await fetch(u,{headers:{...UA,...h}});const t=await r.text();return [r.status,t];}catch(e){return ['ERR',e.message];}}
// 1) site reachable? find the guest key the site embeds
let [s,html]=await get('https://www.pinnacle.com/en/basketball/ncaa/matchups/');
console.log('site',s,String(html).length, String(html).slice(0,150).replace(/\s+/g,' '));
let key=null;
const scripts=[...String(html).matchAll(/src="([^"]+\.js)"/g)].map(m=>m[1]).slice(0,12);
for(const sc of scripts){const u=sc.startsWith('http')?sc:'https://www.pinnacle.com'+sc;const [st,js]=await get(u);const m=String(js).match(/["']?(?:x-api-key|apiKey|API_KEY)["']?\s*[:=]\s*["']([A-Za-z0-9]{24,40})["']/i);if(m){key=m[1];console.log('found key in',u.slice(0,80));break;}}
console.log('key found:',!!key);
for(const [lab,h] of [['no key',{}],['site key',key?{'x-api-key':key}:null]]){
  if(!h)continue;
  const [a,b]=await get(`${BASE}/sports/4/leagues?all=false`,h);
  console.log(`\n[${lab}] leagues`,a,String(b).slice(0,200));
  if(a!==200)continue;
  const lg=JSON.parse(b).filter(l=>/NCAA|NBA/.test(l.name)).map(l=>`${l.id}:${l.name}:${l.matchupCount}`);console.log(lg.slice(0,10).join(' | '));
  const ncaa=JSON.parse(b).find(l=>/^NCAA$/.test(l.name))||JSON.parse(b).find(l=>/NCAA/.test(l.name));
  const [c,mu]=await get(`${BASE}/leagues/${ncaa.id}/matchups`,h);const M=JSON.parse(mu);console.log('matchups',c,M.length,JSON.stringify(M.find(x=>x.type==='matchup')||M[0]).slice(0,500));
  const [d,mk]=await get(`${BASE}/leagues/${ncaa.id}/markets/straight`,h);const K=JSON.parse(mk);console.log('markets',d,K.length,JSON.stringify(K.slice(0,3)).slice(0,700));
  for(const sp of [[15,'football'],[19,'hockey'],[3,'baseball'],[33,'tennis']]){const [e,f]=await get(`${BASE}/sports/${sp[0]}/leagues?all=false`,h);console.log(sp[1],e,e===200?JSON.parse(f).slice(0,6).map(l=>l.name+':'+l.matchupCount).join(', '):String(f).slice(0,80));}
}
