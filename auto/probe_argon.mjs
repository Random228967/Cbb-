// Read-only: shape of Dimers' public predictions page and Polymarket's college games (ARGON sources).
const UA={'user-agent':'Mozilla/5.0 (compatible; DeepEdgeResearch/1.0; personal project)'};
const t=await (await fetch('https://www.dimers.com/cbb/predictions',{headers:UA})).text();
console.log('LEN',t.length,'scripts',[...t.matchAll(/<script([^>]*)>/g)].map(m=>m[1].slice(0,90)).slice(0,30));
const m=t.match(/<script[^>]*id="__NUXT_DATA__"[^>]*>(.*?)<\/script>/s);
if(m){const a=JSON.parse(m[1]);const seen=new Map();const R=(i,d=0)=>{if(typeof i!=='number'||i<0||d>9)return i;const v=a[i];if(v===null||typeof v!=='object')return v;if(Array.isArray(v)){if(typeof v[0]==='string')return v[0].match(/Reactive|Ref/)?R(v[1],d+1):v.slice(0,2);return v.map(x=>R(x,d+1));}const o={};for(const k in v)o[k]=R(v[k],d+1);return o;};
 console.log('NUXT items',a.length);let n=0;a.forEach((v,i)=>{if(v&&typeof v==='object'&&!Array.isArray(v)){const k=Object.keys(v).join(',');if(/prob|pred|score/i.test(k)&&!seen.has(k)){seen.set(k,1);if(n++<14)console.log('OBJ',i,k.slice(0,500),'\n  =',JSON.stringify(R(i,5)).slice(0,1500));}}});
}
const i=t.search(/San Jose State|SJSU|Washington State/i);console.log('TEXT',t.slice(i-200,i+2500).replace(/\s+/g,' '));
console.log('LINKS',[...new Set([...t.matchAll(/href="([^"]*(?:schedule|prediction)[^"]*)"/g)].map(x=>x[1]))].slice(0,12));
const p=[];for(let o=0;o<400;o+=100){const j=await(await fetch(`https://gamma-api.polymarket.com/events?tag_slug=cbb&closed=false&limit=100&offset=${o}`)).json();p.push(...j);if(j.length<100)break;}
console.log('POLY',p.length);for(const e of p.filter(e=>/ vs\.? /i.test(e.title)).slice(0,3))console.log(e.title,e.slug,e.startTime,e.endDate,JSON.stringify((e.markets||[]).map(k=>[k.question,k.sportsMarketType,k.line,k.outcomes,k.outcomePrices,k.bestBid,k.bestAsk,k.liquidity])).slice(0,1300));
