// One-off: NFL legs for a DraftKings 30% parlay boost Dec 27. Main lines + alternates. Delete after.
const K=process.env.ODDS_API_KEY,B='https://api.the-odds-api.com/v4/sports/americanfootball_nfl',BK='draftkings,fanduel,pinnacle,betmgm,williamhill_us,betrivers,espnbet,fanatics,hardrockbet,ballybet';
const J=async u=>{const r=await fetch(u);return [await r.json(),Number(r.headers.get('x-requests-remaining')),r.headers.get('x-requests-last')]};
const [G,l0,c0]=await J(`${B}/odds/?apiKey=${K}&markets=h2h,spreads,totals&bookmakers=${BK}&oddsFormat=american&includeLinks=true`);console.log('XX main',G.length,l0,c0);
const T=G.filter(g=>Date.parse(g.commence_time)>Date.now()+15*60e3&&Date.parse(g.commence_time)<Date.parse('2026-12-28T06:00:00Z'));let left=l0;const out=[];
for(const g of T){let e={};if(left>3060){const [x,l,c]=await J(`${B}/events/${g.id}/odds?apiKey=${K}&markets=alternate_spreads,alternate_totals&bookmakers=${BK}&oddsFormat=american&includeLinks=true`);e=x;left=l;console.log('XX',g.away_team,'@',g.home_team,g.commence_time,'left',l,'cost',c)}
 const m={};for(const src of [g,e])for(const b of src.bookmakers||[])for(const k of b.markets)for(const o of k.outcomes){const mk=k.key.replace('alternate_','');const kk=[mk,'',mk==='spreads'?o.name:'',o.point??'',mk==='spreads'?'':o.name].join('|');(m[kk]||={})[b.key]=[o.price,o.link||null]}
 out.push({g:`${g.away_team} @ ${g.home_team}`,h:g.home_team,a:g.away_team,t:g.commence_time,m})}
const z=(await import('node:zlib')).gzipSync(JSON.stringify(out)).toString('base64');for(let i=0;i<z.length;i+=8000)console.log('ZZ'+String(i/8000).padStart(4,'0')+z.slice(i,i+8000));
const inj=await (await fetch('https://site.api.espn.com/apis/site/v2/sports/football/nfl/injuries')).json();for(const t of inj.injuries||[])for(const p of t.injuries||[])console.log('II',t.displayName,'|',p.athlete?.displayName,'|',p.athlete?.position?.abbreviation,'|',p.status,'|',(p.shortComment||'').slice(0,120));
