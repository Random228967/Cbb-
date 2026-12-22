// Free probe Dec 22: do free feeds carry FanDuel bet-slip ids? One-off, no Odds API.
const UA={'user-agent':'Mozilla/5.0','accept':'application/json'};const d='20261222';
const j=await (await fetch(`https://api.actionnetwork.com/web/v2/scoreboard/ncaab?period=game&division=D1&bookIds=68,1968,69&date=${d}`,{headers:UA})).json();let c={};
for(const g of j.games||[])for(const [b,m] of Object.entries(g.markets||{}))for(const t of ['total','spread','moneyline'])for(const o of m.event?.[t]||[]){const k=b+' '+t;c[k]=c[k]||[0,0];c[k][0]++;if(o.deeplink_id)c[k][1]++}
console.log('XX deeplink ids present [all, with id]',JSON.stringify(c));
for(const g of (j.games||[]).filter(g=>/VCU|Penn State/.test(JSON.stringify(g.teams)))){console.log('XX',g.id,g.teams.map(t=>t.full_name).join(' v '),g.status);for(const b of ['69','1968','68'])console.log('XX',b,JSON.stringify(g.markets?.[b]?.event?.total||null).slice(0,1300))}
const bk=await (await fetch('https://api.actionnetwork.com/web/v1/books',{headers:UA})).json();for(const b of (bk.books||[]).filter(b=>[68,69,1968].includes(b.id)))console.log('XX book',JSON.stringify(b).slice(0,1800));
