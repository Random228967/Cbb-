// Probe DraftKings' public sportsbook content feed (what its website loads). Read-only.
const UA={'user-agent':'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36','accept':'application/json','origin':'https://sportsbook.draftkings.com','referer':'https://sportsbook.draftkings.com/'};
const leagues={NCAAB:92483,NBA:42648,NFL:88808,NHL:42133};
const urls=[];
for(const [k,id] of Object.entries(leagues)){
  urls.push([k+' nash v1 oh',`https://sportsbook-nash.draftkings.com/api/sportscontent/dkusoh/v1/leagues/${id}`]);
}
urls.push(['NCAAB old v5 nj','https://sportsbook-nash-usnj.draftkings.com/sites/US-NJ-SB/api/v5/eventgroups/92483?format=json']);
urls.push(['NCAAB nj v1','https://sportsbook-nash.draftkings.com/api/sportscontent/dkusnj/v1/leagues/92483']);
for(const [lab,u] of urls){
  try{const r=await fetch(u,{headers:UA});const t=await r.text();
    console.log(`\n== ${lab}: HTTP ${r.status} len ${t.length}`);
    if(r.status!==200){console.log(t.slice(0,200));continue;}
    const j=JSON.parse(t);console.log('keys',Object.keys(j).join(','));
    const ev=j.events||[];const mk=j.markets||[];const sel=j.selections||[];
    console.log('events',ev.length,'markets',mk.length,'selections',sel.length);
    if(ev[0])console.log('event0',JSON.stringify(ev[0]).slice(0,600));
    if(mk[0])console.log('market0',JSON.stringify(mk[0]).slice(0,500));
    if(sel[0])console.log('sel0',JSON.stringify(sel[0]).slice(0,600));
    const types=[...new Set(mk.map(m=>m.marketType?.name||m.name))].slice(0,12);console.log('market types',types.join(' | '));
  }catch(e){console.log(lab,'ERR',e.message)}
}
