// One-off: reprice the Fanatics Lamb/Lawrence/Washington boost. ~4 credits. Delete after.
const K=process.env.ODDS_API_KEY,B='https://api.the-odds-api.com/v4/sports/americanfootball_nfl';
const g=(await (await fetch(`${B}/events?apiKey=${K}`)).json()).find(g=>g.home_team==='Dallas Cowboys'&&g.commence_time<'2026-12-28T06');
const r=await fetch(`${B}/events/${g.id}/odds?apiKey=${K}&markets=player_anytime_td,player_pass_tds,player_reception_yds,player_reception_yds_alternate&bookmakers=draftkings,fanduel,pinnacle,betmgm,williamhill_us,betrivers,espnbet,fanatics&oddsFormat=american`);const j=await r.json();console.log('QQ left',r.headers.get('x-requests-remaining'));
const o={};for(const b of j.bookmakers||[])for(const m of b.markets)for(const x of m.outcomes){const w=x.description||'';
 if((m.key==='player_anytime_td'&&/Lamb/.test(w))||(m.key==='player_pass_tds'&&/Lawrence/.test(w))||(m.key.startsWith('player_reception_yds')&&/Parker W/.test(w)&&x.point>60&&x.point<85))((o[`${m.key.includes('yds')?'YDS':m.key} ${w} ${x.name} ${x.point??''}`])||={})[b.key]=x.price}
for(const k of Object.keys(o).sort())console.log('QQ',k,JSON.stringify(o[k]));
