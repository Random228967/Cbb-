// one-off: why the MacFax ratings refresh reads 0 teams
const U=['https://macfax.usu.edu/ncaa/ratings','https://macfax.usu.edu/ncaa','https://macfax.usu.edu/robots.txt'];
for (const u of U){try{const r=await fetch(u,{headers:{'User-Agent':'Mozilla/5.0 (personal research)'}});const raw=await r.text();const h=raw.replace(/\\"/g,'"').replace(/\\u0026/g,'&');
console.log('##',u,r.status,r.url,'len',raw.length,'adjO',(h.match(/adjO/g)||[]).length,'teamId',(h.match(/"teamId"/g)||[]).length);
const i=h.indexOf('"teamId"');console.log(i>=0?h.slice(i-50,i+1500):h.slice(0,900));
const j=h.indexOf('adjO');if(j>=0)console.log('ADJO',h.slice(Math.max(0,j-700),j+400));
console.log('seasons',[...new Set([...h.matchAll(/"season":"([^"]+)"/g)].map(m=>m[1]))].slice(0,8),'updated',(h.match(/[Ll]ast [Uu]pdated.{0,80}/)||[''])[0]);
}catch(e){console.log(u,'ERR',e.message)}}
