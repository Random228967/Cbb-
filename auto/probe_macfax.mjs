import {ratingRows} from './argon.mjs';
for (let k=0;k<2;k++){ const r=await fetch('https://macfax.usu.edu/ncaa/ratings',{headers:{'user-agent':'Mozilla/5.0'}}).catch(e=>({status:String(e),text:async()=>''}));
const raw=await r.text(); console.log('status',r.status,'len',raw.length,'rows',ratingRows(raw,'2026-27').length);
let t='';for(const m of raw.matchAll(/self\.__next_f\.push\(\[1,("(?:[^"\\]|\\.)*")\]\)/gs))try{t+=JSON.parse(m[1])}catch{}
console.log('pushlen',t.length,'heading',[...raw.matchAll(/.{60}20\d\d[-\u2013]\d\d.{60}/g)].slice(0,8).map(m=>m[0]));
for(const k of ['"keys":','adjTempo','teamName','"columns"'])console.log(k,raw.split(k).length-1,t.split(k).length-1,t.slice(Math.max(0,t.indexOf(k)-150),t.indexOf(k)+500));
console.log(raw.replace(/<script.*?<\/script>/gs,'').replace(/<[^>]+>/g,' ').replace(/\s+/g,' ').slice(0,1500));
await new Promise(r=>setTimeout(r,20000));}
