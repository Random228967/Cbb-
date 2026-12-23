// Mocked feeds for auto/argon.mjs. Run in a COPY of the repo: NOW_MS=.. DRY=1 node --import ./tests/argon_mock.mjs auto/argon.mjs   (FIN=1 = games final, SHIFT=points DraftKings moved, MISS=1 = a regular missing)
const NOW=Number(process.env.NOW_MS), day0=new Date(Number(process.env.DAY_MS||NOW)); const at=(h)=>new Date(Date.UTC(day0.getUTCFullYear(),day0.getUTCMonth(),day0.getUTCDate(),h+5,0)).toISOString();
const FIN=!!process.env.FIN, SH=Number(process.env.SHIFT||0);
// [home, away, tip hour ET, home spread, total, dk spread, dk total, dk ml, pin ml]
const GS=[['Duke Blue Devils','Butler Bulldogs',19,-9.5,150.5,-9.5,150.5,[-450,350],[-460,380]],['Kansas Jayhawks','Iowa State Cyclones',21,1.5,145.5,1.5,145.5,[110,-130],[108,-124]],['Houston Cougars','Alcorn State Braves',20,-34.5,140.5,-34.5,140.5,null,null],
 ['North Carolina State Wolfpack','Boston College Eagles',18,-3.5,148.5,-3.5,148.5,[-160,135],[-162,146]],['Purdue Boilermakers','Drake Bulldogs',20,-12.5,139.5,-12.5,139.5,null,null],['Gonzaga Bulldogs','Nevada Wolf Pack',22,-13.5,151.5,-13.5,151.5,null,null],['Akron Zips','Somewhere Unknowns',17,-7.5,150.5,-7.5,150.5,null,null]];
const sp=(v,a=-110,b=-110)=>[{side:'home',value:v,odds:a},{side:'away',value:-v,odds:b}],tt=(v)=>[{side:'over',value:v,odds:-110},{side:'under',value:v,odds:-110}],ml=(m)=>m?[{side:'home',odds:m[0]},{side:'away',odds:m[1]}]:[];
const R=(j,s=200)=>({ok:s<300,status:s,headers:{get:()=>null},json:async()=>j,text:async()=>typeof j==='string'?j:JSON.stringify(j)});
globalThis.fetch=async(u)=>{u=String(u);
 if(u.includes('actionnetwork'))return R({games:u.includes('/ncaab')?GS.map((g,i)=>({id:900+i,start_time:at(g[2]),status:FIN?'complete':'scheduled',home_team_id:1,away_team_id:2,boxscore:FIN?{total_home_points:80,total_away_points:70}:{},teams:[{id:1,full_name:g[0]},{id:2,full_name:g[1]}],
  markets:Object.fromEntries([[68,g[5]+SH,g[6],g[7]],[1968,g[3],g[4],g[8]],[1368,g[3],g[4],g[8]],[1969,g[3],g[4],g[8]],[1964,g[3],g[4],g[8]]].map(([b,s,t,m])=>[b,{event:{spread:sp(s),total:tt(t),moneyline:ml(m)}}]))})):[]});
 if(u.includes('/leagues?all'))return R([{id:9,name:'NCAA'}]);
 if(u.includes('/leagues/9/matchups'))return R(GS.slice(0,5).map((g,i)=>({id:i,type:'matchup',startTime:at(g[2]),participants:[{alignment:'home',name:g[0].split(' ').slice(0,-1).join(' ').replace(/ (Blue|State|Wolf)$/,(x)=>x===' State'?x:'')},{alignment:'away',name:g[1]}]})));
 if(u.includes('/leagues/9/markets'))return R(GS.slice(0,5).flatMap((g,i)=>[{matchupId:i,period:0,status:'open',type:'spread',prices:[{designation:'home',points:g[3],price:-108},{designation:'away',points:-g[3],price:-108}]},{matchupId:i,period:0,status:'open',type:'total',prices:[{designation:'over',points:g[4],price:-108},{designation:'under',points:g[4],price:-108}]},...(g[8]?[{matchupId:i,period:0,status:'open',type:'moneyline',prices:[{designation:'home',price:g[8][0]},{designation:'away',price:g[8][1]}]}]:[])]));
 if(u.includes('/scoreboard'))return R({events:GS.map((g,i)=>({date:at(g[2]),competitions:[{neutralSite:i===1,competitors:[{homeAway:'home',team:{id:String(100+i),displayName:g[0],location:g[0].split(' ').slice(0,-1).join(' ')}},{homeAway:'away',team:{id:String(200+i),displayName:g[1],location:g[1].split(' ').slice(0,-1).join(' ')}}]}]}))});
 if(u.includes('/schedule')){const id=u.split('/teams/')[1].split('/')[0];return R({events:[1,2,3,4].map((n)=>({id:id+'-'+n,date:'2026-12-0'+n,competitions:[{status:{type:{completed:true}}}]}))});}
 if(u.includes('/summary')){const [id,n]=u.split('event=')[1].split('-');return R({boxscore:{players:[{team:{id},statistics:[{labels:['MIN','PTS'],athletes:[1,2,3,4,5,6,7].map((k)=>({athlete:{displayName:'Player '+k+' of '+id},stats:[k===1&&n==='4'&&process.env.MISS?'0':'29','10']}))}]}]}});}
 if(u.includes('news.google'))return R('');
 if(u.includes('kalshi'))return R({events:[]});
 return R({},404);};
