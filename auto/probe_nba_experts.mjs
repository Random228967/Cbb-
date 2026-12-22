// Free FantasyPros probe (Dec 22): per-expert NBA data + NFL per-expert projections, current and past. No Odds API calls.
const FP='https://api.fantasypros.com/public/v2/json',H={'x-api-key':process.env.FANTASYPROS_API_KEY,accept:'application/json'},sleep=ms=>new Promise(r=>setTimeout(r,ms));
async function get(p,quiet){for(let a=0;a<3;a++){const r=await fetch(FP+p,{headers:H});if(r.status===429){await sleep(6000);continue}const t=await r.text();await sleep(2100);let j=null;try{j=JSON.parse(t)}catch{}if(!quiet)console.log('\nXX',r.status,p,j?Object.entries(j).map(([k,v])=>Array.isArray(v)?`${k}[${v.length}]`:`${k}=${JSON.stringify(v).slice(0,90)}`).join(' '):t.slice(0,150));return j}return null}
const ex=await get('/nba/2026/rankings/experts');const E=(ex&&ex.experts)||[];
console.log('XX first expert',JSON.stringify(E[0]).slice(0,900));
console.log('XX expert keys with accuracy:',E.filter(e=>JSON.stringify(e).includes('accuracy')).length,'of',E.length);
for(const t of ['daily','weekly','ros','draft']){const j=await get(`/nba/2026/rankings/experts?type=${t}`);const L=(j&&j.experts)||[];console.log('XX',t,'experts',L.length,'| accuracy fields',JSON.stringify([...new Set(L.flatMap(e=>Object.keys(e).filter(k=>/acc|rank/i.test(k))))]),'|',L.slice(0,12).map(e=>`${e.expert_id}:${e.name}/${e.source}/${JSON.stringify(e.accuracy_weekly||e.accuracy||null)?.slice(0,60)}`).join(' ; '))}
const base=await get('/nba/2026/projections?type=daily');console.log('XX base sample',JSON.stringify(((base&&base.player)||[])[0]).slice(0,700));
const key=p=>p.name,B=new Map(((base&&base.player)||[]).map(p=>[key(p),p]));
const cmp=(l,j)=>{const P=(j&&j.player)||[];const c=P.filter(p=>B.has(key(p)));console.log('XX cmp',l,'n',P.length,'same pts',c.filter(p=>p.points===B.get(key(p)).points).length,'/',c.length)};
for(const e of E.slice(0,4))for(const q of ['filters','expert','expert_id','experts'])cmp(`${q}=${e.expert_id} ${e.source}`,await get(`/nba/2026/projections?type=daily&${q}=${e.expert_id}`,true));
for(const q of ['experts=true','experts=show','sources=true'])await get(`/nba/2026/projections?type=daily&${q}`);
for(const p of ['/nba/2026/consensus-rankings?position=ALL&type=daily','/nba/2026/consensus-rankings?position=ALL&type=daily&experts=true','/nba/2026/consensus-rankings?type=weekly&position=ALL','/nba/2026/accuracy','/nba/2026/experts/accuracy','/nba/2026/player-props','/nba/2026/props']){const j=await get(p);if(j&&j.players)console.log('XX sample',JSON.stringify(j.players[0]).slice(0,500))}
const nx=await get('/nfl/2026/rankings/experts?type=weekly');const acc=e=>e.accuracy_weekly&&e.accuracy_weekly.ALL,N=((nx&&nx.experts)||[]);const top=N.filter(acc).sort((a,b)=>acc(a)-acc(b));
console.log('XX NFL ranked',top.length);
const all=await get('/nfl/2026/projections?position=WR&week=14');const A=new Map(((all&&all.players)||[]).map(p=>[p.fpid,p.stats]));console.log('XX nfl top keys',JSON.stringify({...all,players:0}).slice(0,600));
let own=0;for(const e of top.slice(0,30)){const j=await get(`/nfl/2026/projections?position=WR&week=14&filters=${e.expert_id}`,true);const P=((j&&j.players)||[]).filter(p=>p.stats.rec_yds>20&&A.has(p.fpid));const same=P.filter(p=>p.stats.rec_yds===A.get(p.fpid).rec_yds).length;const d=P.length>10&&same<P.length*.5;own+=d;console.log('XX NFL',acc(e),e.name,'/',e.source,'rows',P.length,'same as blend',same,d?'OWN PROJECTIONS':'')}
console.log('XX NFL top-30 with own projections',own);
