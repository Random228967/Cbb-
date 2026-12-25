// One-off (Dec 25, user request): Rams-Seahawks passing yards prices. Never bets.
const O = process.env.ODDS_API_KEY, H = 'https://api.the-odds-api.com/v4/sports/americanfootball_nfl', J = async (u) => { const r = await fetch(u); return [await r.json(), r.headers.get('x-requests-remaining')]; };
const [ev] = await J(`${H}/events?apiKey=${O}&commenceTimeTo=2026-12-26T08:00:00Z`); const e = ev.find((x) => /Seahawks/.test(x.home_team));
const [g, l] = await J(`${H}/events/${e.id}/odds?apiKey=${O}&bookmakers=draftkings,fanduel,pinnacle,betmgm,williamhill_us,betrivers,fanatics,hardrockbet,espnbet,novig&oddsFormat=american&markets=player_pass_yds,player_pass_yds_alternate`); console.log('LEFT', l, g.message || '');
for (const b of g.bookmakers || []) for (const m of b.markets) for (const o of m.outcomes) if (m.key === 'player_pass_yds' || (o.point >= 214 && o.point <= 236)) console.log('PY', b.key, m.key === 'player_pass_yds' ? 'main' : 'alt', o.description, o.name, o.point, o.price);
