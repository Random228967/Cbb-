// ARGON live dry run on real feeds: no alerts, nothing saved (this workflow never commits). ARGS = YYYY-MM-DDTHH:MM (UTC) to pretend it is that time.
import fs from 'node:fs'; import { execSync } from 'node:child_process';
const env={...process.env,DRY:'1',DUMP:'1'};if(process.env.ARGS)env.NOW_MS=String(Date.parse(process.env.ARGS+':00Z'));
fs.writeFileSync('argon_ledger.json',JSON.stringify({schema:'argon_v1',picks:[],days:{}}));try{fs.unlinkSync('argon_sources.json')}catch(e){}
console.log(execSync('node auto/argon.mjs',{env,encoding:'utf8'}));console.log(execSync('python3 tests/argon_verify.py argon_dump.json',{encoding:'utf8'}));
const d=JSON.parse(fs.readFileSync('argon_dump.json')),s=new Map();for(const x of d)if(!s.has(x.matchup))s.set(x.matchup,x);
for(const x of s.values())console.log('GAME',x.matchup,x.neutral?'(N)':'','| pin',JSON.stringify(x.pin?.s?.[0]),JSON.stringify(x.pin?.t?.[0]),'| dim',JSON.stringify(x.dim),'| bpi',JSON.stringify(x.bpi),'| mac',x.mac?x.mac.margin.toFixed(1)+' / '+(x.mac.total+x.off).toFixed(1):null);
for(const x of d.slice(0,14))console.log('TOP',(x.edge*100).toFixed(1),x.selection,x.price,x.matchup,'sharp',x.p_sharp,'model',x.p_model,JSON.stringify(x.src));
