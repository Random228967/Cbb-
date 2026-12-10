const UA={'user-agent':'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36',accept:'text/html'};
const d=new Date(Date.now()-5*3600e3).toISOString().slice(0,10);
const sports=['nba-basketball','ncaa-basketball','nfl-football','college-football','nhl-hockey','mlb-baseball','soccer','english-premier-league','ufc','tennis','wnba-basketball','ncaa-womens-basketball'];
const mk={spread:'',ml:'money-line/full-game/',tot:'totals/full-game/'};
for(const s of sports){for(const [k,p] of Object.entries(mk)){
 const u=`https://www.sportsbookreview.com/betting-odds/${s}/${p}?date=${d}`;
 try{const r=await fetch(u,{headers:UA});const t=await r.text();const m=t.match(/<script id="__NEXT_DATA__" type="application\/json">(.*?)<\/script>/s);
  let rows=[];if(m){rows=(JSON.parse(m[1]).props?.pageProps?.oddsTables||[]).flatMap(x=>x?.oddsTableModel?.gameRows||[]);}
  const g=rows[0];const books=g?(g.oddsViews||[]).filter(Boolean).map(v=>v.sportsbook).join(','):'';
  console.log(`${s} ${k} http ${r.status} games ${rows.length} books ${books}`);
  if(g&&k==='ml'&&s==='nba-basketball')console.log('ML sample',JSON.stringify(g.oddsViews.find(Boolean)?.currentLine),JSON.stringify(g.gameView).slice(0,300));
  if(g&&k==='spread'&&s==='nhl-hockey')console.log('NHL spread sample',JSON.stringify(g.oddsViews.find(Boolean)?.currentLine));
 }catch(e){console.log(s,k,'ERR',e.message)}
 await new Promise(r=>setTimeout(r,700));}}
