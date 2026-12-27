// One-off: pregame reprice, Jaguars-Cowboys. ~6 credits. Delete after.
const K=process.env.ODDS_API_KEY,B='https://api.the-odds-api.com/v4/sports/americanfootball_nfl';
const g=(await (await fetch(`${B}/events?apiKey=${K}`)).json()).find(g=>g.home_team==='Dallas Cowboys'&&g.commence_time<'2026-12-28T06');
const r=await fetch(`${B}/events/${g.id}/odds?apiKey=${K}&markets=h2h,spreads,totals,alternate_spreads,alternate_totals,alternate_team_totals,player_receptions&bookmakers=draftkings,fanduel,pinnacle,betmgm,williamhill_us,betrivers,espnbet,fanatics&oddsFormat=american`);const j=await r.json();console.log('QQ left',r.headers.get('x-requests-remaining'),j.commence_time);
const o={};for(const b of j.bookmakers||[])for(const m of b.markets)for(const x of m.outcomes){const mk=m.key.replace('alternate_',''),w=x.description||'';let k=null;
 if(mk==='h2h')k='ML '+x.name;if(mk==='spreads'&&[2.5,3,3.5,5.5].includes(Math.abs(x.point)))k='SP '+x.name+' '+x.point;if(mk==='totals'&&(m.key==='totals'||[57.5,59.5].includes(x.point)))k='TOT '+x.name+' '+x.point;
 if(mk==='team_totals'&&[20.5,30.5,34.5,36.5].includes(x.point))k='TT '+w+' '+x.name+' '+x.point;if(mk==='player_receptions'&&/Javonte|Parker W|Brian Tho/.test(w))k='REC '+w+' '+x.name+' '+x.point;
 if(k)(o[k]||={})[b.key]=x.price}
for(const k of Object.keys(o).sort())console.log('QQ',k,JSON.stringify(o[k]));
