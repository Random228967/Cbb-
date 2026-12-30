process.env.ARGON_LIB='1';import fs from 'node:fs';const {ratingRows}=await import('./argon.mjs');
const raw=await (await fetch('https://macfax.usu.edu/ncaa/ratings',{headers:{'user-agent':'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36'}})).text();
const R=ratingRows(raw,'2026-27'),bad=ratingRows(raw,'2025-26');console.log('rows',R.length,'wrong season rows',bad.length,JSON.stringify(R.slice(0,3)));
const cur=JSON.parse(fs.readFileSync('argon_ratings.json','utf8'));const N=new Set(Object.keys(cur.teams)),F=new Map(R);
const AL={ 'Miami (FL)': 'Miami FL', 'NC State': 'N.C. State', 'Miami (OH)': 'Miami OH', 'McNeese': 'McNeese St.', 'Western Mich.': 'Western Michigan', 'Eastern Mich.': 'Eastern Michigan', 'Cal St. Northridge': 'CSUN', 'UMKC': 'Kansas City', 'SIU Edwardsville': 'SIUE', 'Southeast Missouri St.': 'Southeast Missouri', 'Nicholls St.': 'Nicholls', 'New Orleans': 'LSU New Orleans' };
const G=new Map(R.map(([n,v])=>[AL[n]||n,v]));console.log('missing',[...N].filter(n=>!G.has(n)),'extra',[...G.keys()].filter(n=>!N.has(n)));
let s=[0,0,0],n=0,mx=[0,''];for(const k of N){const g=G.get(k);if(!g)continue;n++;for(let i=0;i<3;i++)s[i]+=(g[i]-cur.teams[k][i])**2;const d=Math.abs(g[0]-cur.teams[k][0]);if(d>mx[0])mx=[d,k]}
console.log('rms vs saved',s.map(x=>Math.sqrt(x/n).toFixed(2)),'n',n,'max',mx,'range ok',[...G.values()].every(v=>v[0]>80&&v[0]<140&&v[1]>85&&v[1]<135&&v[2]>58&&v[2]<80));
