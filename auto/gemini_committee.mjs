// One-off (Dec 24, user request): current Texans-Eagles total at his books. Never bets.
const O = process.env.ODDS_API_KEY, H = 'https://api.the-odds-api.com/v4/sports/americanfootball_nfl';
const ev = await (await fetch(`${H}/events?apiKey=${O}&commenceTimeTo=2026-12-25T08:00:00Z`)).json(); const e = ev.find((x) => /Eagles/.test(x.home_team));
const r = await fetch(`${H}/events/${e.id}/odds?apiKey=${O}&bookmakers=draftkings,fanduel,fanatics,pinnacle&oddsFormat=american&markets=totals&includeLinks=true`); const g = await r.json(); console.log('LEFT', r.headers.get('x-requests-remaining'));
for (const b of g.bookmakers) for (const o of b.markets[0].outcomes) console.log('TT', b.key, b.markets[0].last_update, o.name, o.point, o.price, o.link || '');
