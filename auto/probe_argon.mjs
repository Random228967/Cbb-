// Read-only: Dimers prediction page text and Polymarket's college tag (ARGON sources).
const UA={'user-agent':'Mozilla/5.0 (compatible; DeepEdgeResearch/1.0; personal project)'};
const T=async(u)=>(await fetch(u,{headers:UA})).text();const strip=(h)=>h.replace(/<script.*?<\/script>|<style.*?<\/style>|<svg.*?<\/svg>/gs,'').replace(/<!--.*?-->/gs,'').replace(/<[^>]+>/g,'|').replace(/(\s*\|\s*)+/g,'|');
const l=await T('https://www.dimers.com/cbb/predictions');const i=l.indexOf('href="/cbb/predictions/2026_52_sjsu_ucsd"');console.log('LISTHTML',l.slice(Math.max(0,i-300),i+5000).replace(/\s+/g,' '));
const s=strip(l);const k=s.indexOf('San Jose');console.log('\nLISTTEXT',s.slice(Math.max(0,k-700),k+900));
const g=await T('https://www.dimers.com/cbb/predictions/2026_52_wsu_ewu');const st=strip(g);console.log('\nGAMELEN',g.length,'TEXT',st.slice(0,5500));
const j=[...g.matchAll(/"?(?:home_?win|homeWin|win_?prob|probabilit)[^{}]{0,300}/gi)].slice(0,6).map(x=>x[0]);console.log('\nJSONISH',j);
const sp=await(await fetch('https://gamma-api.polymarket.com/sports')).json();console.log('\nSPORTS',JSON.stringify((sp||[]).filter(x=>/cbb|ncaa|college/i.test(JSON.stringify(x)))).slice(0,900));
