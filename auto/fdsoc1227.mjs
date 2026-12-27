// One-off: soccer lines for a FanDuel boost Dec 27. Delete after.
const K=process.env.ODDS_API_KEY,A='https://api.the-odds-api.com/v4/sports',BK='draftkings,fanduel,pinnacle,betmgm,williamhill_us,betrivers,espnbet,fanatics,hardrockbet,ballybet';
let left=9999;const out=[];
for(const s of ['soccer_epl','soccer_efl_champ','soccer_portugal_primeira_liga','soccer_spl']){if(left<3090)break;
 const r=await fetch(`${A}/${s}/odds/?apiKey=${K}&markets=h2h,spreads,totals&bookmakers=${BK}&oddsFormat=american&includeLinks=true`);const G=await r.json();left=Number(r.headers.get('x-requests-remaining'));console.log('XX',s,G.length,left,r.headers.get('x-requests-last'));
 for(const g of G.filter(g=>Date.parse(g.commence_time)>Date.now()&&g.commence_time<'2026-12-31'))out.push(g)}
const z=(await import('node:zlib')).gzipSync(JSON.stringify(out)).toString('base64');for(let i=0;i<z.length;i+=8000)console.log('ZZ'+String(i/8000).padStart(4,'0')+z.slice(i,i+8000));
