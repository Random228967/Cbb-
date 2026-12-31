process.env.ARGON_LIB='1';process.env.NO_RATINGS='1';const {ratingRows}=await import('./argon.mjs');import fs from 'node:fs';
const raw=await(await fetch('https://macfax.usu.edu/ncaa/ratings',{headers:{'user-agent':'Mozilla/5.0'}})).text();
const R=ratingRows(raw,'2026-27'),cur=JSON.parse(fs.readFileSync('argon_ratings.json')).teams;console.log('rows',R.length,'wrong season',ratingRows(raw,'2025-26').length,'stale now',ratingRows(raw,'2026-27',Date.parse('2027-02-20')).length,'jan5',ratingRows(raw,'2026-27',Date.parse('2027-01-05T12:00Z')).length);
let d=[];for(const [n,v] of R)if(cur[n])d.push((v[0]-cur[n][0])**2);console.log('matched',d.length,'rms',Math.sqrt(d.reduce((a,b)=>a+b,0)/d.length),R.slice(0,3));
