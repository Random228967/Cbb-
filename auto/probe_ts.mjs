const UA={'user-agent':'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36',accept:'text/html'};
const days=['2026-12-10','2026-12-12','2026-12-13'];
const slugs=['tennis','english-premier-league','spanish-la-liga','german-bundesliga','italian-serie-a','french-ligue-1','uefa-champions-league','mls','soccer/english-premier-league','epl'];
const pages={main:'',ml:'money-line/full-game/',tot:'totals/full-game/'};
async function rows(u){try{const r=await fetch(u,{headers:UA});if(!r.ok)return {s:r.status,rows:[]};const t=await r.text();const m=t.match(/<script id="__NEXT_DATA__" type="application\/json">(.*?)<\/script>/s);if(!m)return {s:'nodata',rows:[]};return {s:200,rows:(JSON.parse(m[1]).props?.pageProps?.oddsTables||[]).flatMap(x=>x?.oddsTableModel?.gameRows||[])};}catch(e){return {s:'ERR',rows:[]}}}
for(const sl of slugs){for(const d of days){let line=`${sl} ${d}:`;for(const [k,p] of Object.entries(pages)){const {s,rows:R}=await rows(`https://www.sportsbookreview.com/betting-odds/${sl}/${p}?date=${d}`);line+=` ${k}=${s}/${R.length}`;
 if(R.length&&k!=='tot'&&d===days[1]||(R.length&&sl==='tennis'&&k==='main')){const g=R[0];const v=(g.oddsViews||[]).find(Boolean);console.log(`  sample ${sl} ${k}: league=${g.gameView?.leagueName} ${g.gameView?.awayTeam?.fullName||g.gameView?.awayTeam?.name} @ ${g.gameView?.homeTeam?.fullName||g.gameView?.homeTeam?.name} books=${(g.oddsViews||[]).filter(Boolean).map(x=>x.sportsbook).join(',')} line=${JSON.stringify(v?.currentLine)}`);
  if(sl==='tennis')console.log('  tennis leagues:',[...new Set(R.map(x=>x.gameView?.leagueName))].join(' | '));}
 await new Promise(r=>setTimeout(r,600));}
console.log(line);}}
// Pinnacle soccer + tennis leagues
const P='https://guest.api.arcadia.pinnacle.com/0.1',H={'user-agent':UA['user-agent'],accept:'application/json',origin:'https://www.pinnacle.com',referer:'https://www.pinnacle.com/'};
for(const [id,n] of [[29,'soccer'],[33,'tennis']]){const r=await fetch(`${P}/sports/${id}/leagues?all=false`,{headers:H});const L=await r.json();console.log(`\nPINNACLE ${n}: ${L.length} leagues with games:`,L.filter(l=>l.matchupCount>0).slice(0,40).map(l=>`${l.name}(${l.matchupCount})`).join(', '));}
