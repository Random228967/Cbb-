// One-off: live Jaguars-Cowboys prices. Delete after.
const K = process.env.ODDS_API_KEY; const S='https://api.the-odds-api.com/v4/sports';
const r0 = await fetch(`${S}?apiKey=${K}`); const left = +r0.headers.get('x-requests-remaining'); console.log('LEFT', left);
if (!(left > 3020)) { console.log('STOP: too close to 3,000'); process.exit(0); }
const ev = await (await fetch(`${S}/americanfootball_nfl/events?apiKey=${K}`)).json();
const e = ev.find((x) => x.home_team === 'Dallas Cowboys' && x.away_team === 'Jacksonville Jaguars'); console.log(e?.id, e?.commence_time);
const m = 'h2h,spreads,totals,player_receptions,player_reception_yds,player_pass_yds,player_rush_yds,player_pass_tds';
const r = await fetch(`${S}/americanfootball_nfl/events/${e.id}/odds?apiKey=${K}&regions=us&oddsFormat=american&markets=${m}`);
const j = await r.json(); console.log('LEFT', r.headers.get('x-requests-remaining'), new Date().toISOString());
for (const b of j.bookmakers || []) for (const k of b.markets) console.log(b.key, k.key, k.last_update, k.outcomes.map((o) => `${o.description || ''} ${o.name} ${o.point ?? ''} ${o.price}`).join(' | '));
