// One-off: NFL lines + soccer event list for FanDuel boosts Dec 27. Delete after.
const K=process.env.ODDS_API_KEY,A='https://api.the-odds-api.com/v4/sports',B=A+'/americanfootball_nfl',BK='draftkings,fanduel,pinnacle,betmgm,williamhill_us,betrivers,espnbet,fanatics,hardrockbet,ballybet';
const J=async u=>{const r=await fetch(u);return [await r.json(),Number(r.headers.get('x-requests-remaining')),r.headers.get('x-requests-last')]};
const Q=`&bookmakers=${BK}&oddsFormat=american&includeLinks=true`;
const [G,l0,c0]=await J(`${B}/odds/?apiKey=${K}&markets=h2h,spreads,totals${Q}`);let left=l0;console.log('XX main',G.length,l0,c0);const out=[];
for(const g of G.filter(g=>Date.parse(g.commence_time)>Date.now()+10*60e3&&g.commence_time<'2026-12-29T12')){let e={};const jd=/Jaguars/.test(g.away_team);
 if(left>3070){const [x,l,c]=await J(`${B}/events/${g.id}/odds?apiKey=${K}&markets=alternate_spreads,alternate_totals${jd?',alternate_team_totals,player_reception_yds,player_rush_yds,player_pass_yds,player_receptions,player_anytime_td':''}${Q}`);e=x;left=l;console.log('XX',g.away_team,'@',g.home_team,g.commence_time,l,c)}
 const m={};for(const src of [g,e])for(const b of src.bookmakers||[])for(const k of b.markets)for(const o of k.outcomes){const mk=k.key.replace('alternate_','');const kk=mk==='spreads'?[mk,'',o.name,o.point,''].join('|'):mk==='totals'||mk==='h2h'?[mk,'','',o.point??'',o.name].join('|'):[mk,'',o.description,o.point??'',o.name].join('|');(m[kk]||={})[b.key]=[o.price,o.link||null]}
 out.push({g:`${g.away_team} @ ${g.home_team}`,h:g.home_team,a:g.away_team,t:g.commence_time,m})}
const z=(await import('node:zlib')).gzipSync(JSON.stringify(out)).toString('base64');for(let i=0;i<z.length;i+=8000)console.log('ZZ'+String(i/8000).padStart(4,'0')+z.slice(i,i+8000));
const S=(await (await fetch(`${A}?apiKey=${K}`)).json()).filter(s=>s.group==='Soccer'&&!s.has_outrights);
for(const s of S){const ev=await (await fetch(`${A}/${s.key}/events?apiKey=${K}`)).json();for(const g of (Array.isArray(ev)?ev:[]).filter(g=>Date.parse(g.commence_time)>Date.now()&&Date.parse(g.commence_time)<Date.now()+72*3600e3))console.log('SS',s.key,g.commence_time,g.home_team,'v',g.away_team)}
