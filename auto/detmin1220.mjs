// Dec 20: Lions @ Vikings, every Fanatics market vs other books (main lines + props). Pinnacle no-vig for main lines. ~30 credits.
const KEY = process.env.ODDS_API_KEY;
const get = async (u) => { const r = await fetch(u); console.log('left', r.headers.get('x-requests-remaining')); return r.json(); };
const ev = await get(`https://api.the-odds-api.com/v4/sports/americanfootball_nfl/events?apiKey=${KEY}`);
const g = ev.find((x) => /Detroit/.test(x.away_team + x.home_team) && /Minnesota/.test(x.away_team + x.home_team));
if (!g) { console.log('NOGAME', ev.map((x) => x.away_team + '@' + x.home_team).join('|')); process.exit(0); }
console.log('GAME', g.id, g.commence_time, g.away_team, '@', g.home_team);
const MK = 'h2h,spreads,totals,alternate_spreads,alternate_totals,player_pass_yds,player_pass_tds,player_pass_completions,player_pass_attempts,player_rush_yds,player_rush_attempts,player_reception_yds,player_receptions,player_anytime_td,player_rush_reception_yds';
const j = await get(`https://api.the-odds-api.com/v4/sports/americanfootball_nfl/events/${g.id}/odds?apiKey=${KEY}&regions=us,us2,eu&markets=${MK}&oddsFormat=american&includeLinks=true`);
for (const B of j.bookmakers || []) for (const m of B.markets || []) for (const o of m.outcomes || []) console.log('ROW ' + JSON.stringify([B.key, m.key, o.description || '', o.name, o.point ?? null, o.price, B.key === 'fanatics' ? (o.link || m.link || B.link || null) : null]));
