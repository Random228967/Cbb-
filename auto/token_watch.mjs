// NBA "10 Up" promo check, free feeds only (0 Odds API credits). ARGS = days ahead (default 0). Prints only; never bets.
const H={'user-agent':'Mozilla/5.0',accept:'application/json'},P='https://guest.api.arcadia.pinnacle.com/0.1',PH={...H,origin:'https://www.pinnacle.com',referer:'https://www.pinnacle.com/'};
const J=async(u,h=H)=>{for(let i=0;i<3;i++){try{const r=await fetch(u,{headers:h,signal:AbortSignal.timeout(20000)});if(r.ok)return await r.json();console.log('QQ HTTP',r.status,u.slice(0,70))}catch(e){console.log('QQ',e.name)}await new Promise(s=>setTimeout(s,3000))}return null};
const N=+(process.env.ARGS||0),day=(n)=>new Date(Date.now()+n*864e5).toLocaleDateString('en-CA',{timeZone:'America/New_York'}).replace(/-/g,'');
const dec=(a)=>a>0?1+a/100:1-100/a,nv=(a,b)=>(1/dec(a))/(1/dec(a)+1/dec(b));
const T=[[.2,.17],[.3,.195],[.4,.195],[.5,.151],[.6,.131],[.7,.095],[.8,.079]];   // led by 10 and still lost, 2,815 games
const ex=(p)=>{if(p<=.2)return .17*Math.min(1,p/.2);for(let i=0;i<T.length-1;i++){const[a,x]=T[i],[b,y]=T[i+1];if(p<=b)return x+(y-x)*(p-a)/(b-a)}return .079*(1-p)/.2};
const med=(a)=>{a=[...a].sort((x,y)=>x-y);return a.length?(a[(a.length-1)>>1]+a[a.length>>1])/2:null};
const mu=await J(`${P}/leagues/487/matchups`,PH)||[],mk=await J(`${P}/leagues/487/markets/straight`,PH)||[],pin={};
for(const m of mu){if(m.type!=='matchup'||m.parentId||!m.participants)continue;const q=mk.find(x=>x.matchupId===m.id&&x.type==='moneyline'&&x.period===0);if(!q)continue;const g=(d)=>q.prices.find(p=>p.designation===d)?.price;const h=m.participants.find(p=>p.alignment==='home')?.name,a=m.participants.find(p=>p.alignment==='away')?.name;pin[`${a}|${h}|${m.startTime.slice(0,10)}`]=[g('away'),g('home')]}
console.log('QQ now',new Date().toISOString(),'pinnacle games',Object.keys(pin).length);
const book={};for(const b of (await J('https://api.actionnetwork.com/web/v1/books'))?.books||[])book[b.id]=b.display_name;
const R=[];
for(let n=0;n<=N;n++){const j=await J(`https://api.actionnetwork.com/web/v2/scoreboard/nba?period=game&bookIds=15,30,68,69,71,75,79,123,1968&date=${day(n)}`);
 for(const g of j?.games||[]){if(g.status!=='scheduled')continue;const nm=(id)=>g.teams.find(t=>t.id===id),A=nm(g.away_team_id).full_name,Hm=nm(g.home_team_id).full_name,X={};
  for(const[id,m]of Object.entries(g.markets||{})){const o=m.event?.moneyline||[],a=o.find(x=>x.side==='away'),h=o.find(x=>x.side==='home');if(a?.odds&&h?.odds)X[id]=[a.odds,h.odds,a.outcome_id??a.market_id]}
  const fd=X[69],pk=pin[`${A}|${Hm}|${g.start_time.slice(0,10)}`],us=Object.entries(X).filter(([i])=>!['15','30','69'].includes(i));
  console.log('QG',day(n),g.start_time,A,'@',Hm,'FD',fd?.slice(0,2)+'','PIN',pk+'','US',us.map(([i,v])=>`${book[i]||i} ${v[0]}/${v[1]}`).join('; '));if(!fd)continue;
  for(const s of[0,1]){const pp=pk?.[0]&&pk?.[1]?nv(pk[s],pk[1-s]):null,u=med(us.map(([,v])=>nv(v[s],v[1-s]))),p=Math.min(...[pp,u].filter(Boolean));if(!isFinite(p))continue;const c=p+ex(p);R.push({day:day(n),team:s?Hm:A,opp:s?A:Hm,at:g.start_time,odds:fd[s],pin:pp&&+pp.toFixed(3),us:u&&+u.toFixed(3),cash:+c.toFixed(3),ev:+(c*dec(fd[s])-1).toFixed(3),min15:Math.round((1.45/c-1)*100)})}}}
R.sort((a,b)=>b.ev-a.ev);for(const r of R.slice(0,24))console.log('QR',JSON.stringify(r));
const inj=await J('https://site.api.espn.com/apis/site/v2/sports/basketball/nba/injuries');const want=new Set(R.flatMap(r=>[r.team,r.opp]));
for(const t of inj?.injuries||[])if(want.has(t.displayName))console.log('QI',t.displayName,(t.injuries||[]).map(p=>`${p.athlete?.displayName} ${p.status} ${(p.date||'').slice(5,16)}`).join('; '));
