// Mocked feeds for auto/ev_scan.mjs (SCEN=ok|oamiss|oa502|put502|sbr,noan; PL= Pinnacle total; FDL= FanDuel total). Run a COPY of the repo's auto/ folder with: node --import ./tests/scanner_mock.mjs auto/ev_scan.mjs
import fs from 'node:fs';
const SF='/tmp/scanner_test_state.json';const st=fs.existsSync(SF)?JSON.parse(fs.readFileSync(SF)):{files:{},puts:[],oa:0};const save=()=>fs.writeFileSync(SF,JSON.stringify(st));
const SC=process.env.SCEN||'';
const H=(o={})=>({get:k=>o[k.toLowerCase()]??null});
const R=(status,j,h)=>({ok:status>=200&&status<300,status,headers:H(h),json:async()=>j,text:async()=>typeof j==='string'?j:JSON.stringify(j)});
const start=new Date(Date.now()+8*36e5);start.setUTCMinutes(0,0,0);const S=start.toISOString();
const et=new Date().toLocaleDateString('en-CA',{timeZone:'America/New_York'}).replace(/-/g,'');
const total=(v,o,u)=>[{side:'over',value:v,odds:o},{side:'under',value:v,odds:u}];
const FDL=Number(process.env.FDL||148.5), OTH=Number(process.env.OTH||150.5), PL=Number(process.env.PL||151);
const an={games:[{id:1,start_time:S,status:'scheduled',home_team_id:1,away_team_id:2,teams:[{id:1,full_name:'Butler Bulldogs',location:'Butler'},{id:2,full_name:'Drake Bulldogs',location:'Drake'}],
 markets:Object.fromEntries([[1968,FDL],[68,OTH],[1368,OTH],[1969,OTH],[1964,OTH],[79,OTH]].map(([b,l])=>[b,{event:{total:total(l,-110,-110)}}]))}]};
const sbrRow=(kind)=>{const N=(b,l)=>({sportsbook:b,currentLine:{total:l,overOdds:-110,underOdds:-110,homeSpread:null}});return [{gameView:{gameId:777,startDate:S,gameStatusText:'',homeTeam:{fullName:'Butler Bulldogs'},awayTeam:{fullName:'Drake Bulldogs'}},oddsViews:kind==='t'?[N('fanduel',FDL),N('draftkings',OTH),N('betmgm',OTH),N('caesars',OTH),N('bet365',OTH),N('bet_rivers_ny',OTH)]:[]}]};
globalThis.fetch=async(u,o={})=>{u=String(u);
 if(u.includes('api.github.com')){const p=decodeURIComponent(u.split('/contents/')[1].split('?')[0]);
  if(o.method==='PUT'){const b=JSON.parse(o.body);const f=st.files[p];if(f&&f.sha!==b.sha)return R(409,{});if(SC.includes('put502')&&p==='ev_ledger.json'){st.puts.push('502 '+p);save();return R(502,{})}
   st.files[p]={sha:String(Math.random()),c:b.content};st.puts.push(p);save();return R(200,{})}
  const f=st.files[p];if(p==='auto/notify.json')return R(200,{sha:'n',content:fs.readFileSync('auto/notify.json').toString('base64')});
  return f?R(200,{sha:f.sha,content:f.c}):R(404,{});}
 if(u.includes('sportsbookreview')){const k=u.includes('totals')?'t':'x';const on=SC.includes('sbr')&&u.includes('ncaa-basketball')&&u.includes(et.replace(/(....)(..)(..)/,'$1-$2-$3'));
  const g=on?sbrRow(k):[];return R(200,`<script id="__NEXT_DATA__" type="application/json">${JSON.stringify({props:{pageProps:{oddsTables:[{oddsTableModel:{gameRows:g}}]}}})}</script>`)}
 if(u.includes('actionnetwork'))return R(200,u.includes('/ncaab')&&u.includes(et)&&!SC.includes('noan')?an:{games:[]});
 if(u.includes('/leagues?all'))return R(200,[{id:9,name:'NCAA'}]);
 if(u.includes('/leagues/9/matchups'))return R(200,process.env.PSPORT==='x'?[]:[{id:5,type:'matchup',startTime:S,participants:[{alignment:'home',name:'Butler'},{alignment:'away',name:'Drake'}]}]);
 if(u.includes('/leagues/9/markets'))return R(200,[{matchupId:5,period:0,status:'open',type:'total',limits:[],prices:[{designation:'over',points:PL,price:-110},{designation:'under',points:PL,price:-110}]}]);
 if(u.includes('/v4/sports/?'))return R(SC.includes('oa502')?502:200,[],SC.includes('oa502')?{}:{'x-requests-remaining':'7990'});if(u.includes('the-odds-api')){st.oa++;save();if(SC.includes('oa502'))return R(502,{});const sd=process.env.OAL?Number(process.env.OAL):FDL;return R(200,SC.includes('oamiss')?[]:[{home_team:'Butler Bulldogs',away_team:'Drake Bulldogs',commence_time:S,bookmakers:[{key:'fanduel',markets:[{key:'totals',outcomes:[{name:'Over',point:sd,price:-110},{name:'Under',point:sd,price:-110}]}]}]}],{'x-requests-remaining':String(8000-st.oa)})}
 if(u.includes('kalshi'))return R(200,{events:[]});
 return R(404,{});};
const T=setTimeout;globalThis.setTimeout=(f,ms,...a)=>T(f,Math.min(ms||0,2),...a);
