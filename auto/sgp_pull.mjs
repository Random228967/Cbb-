const K = process.env.ODDS_API_KEY, B = 'https://api.the-odds-api.com/v4/sports/americanfootball_nfl';
const ev = await (await fetch(`${B}/events?apiKey=${K}`)).json(), g = ev.find((x) => /Seahawks/.test(x.home_team) && /Rams/.test(x.away_team)); console.log('EV', g?.id, g?.commence_time);
const M = 'player_pass_yds,player_pass_attempts,player_pass_completions,player_rush_yds,player_rush_attempts,player_receptions,player_reception_yds,player_reception_yds_alternate,player_receptions_alternate,player_rush_yds_alternate,player_pass_yds_alternate,totals,spreads';
const r = await fetch(`${B}/events/${g.id}/odds?apiKey=${K}&bookmakers=draftkings,fanduel,fanatics,betmgm,espnbet,betrivers,williamhill_us,hardrockbet,bovada,pinnacle&markets=${M}&oddsFormat=decimal&includeLinks=true&includeSids=true`), j = await r.json();
console.log('CREDITS', r.status, r.headers.get('x-requests-last'), r.headers.get('x-requests-remaining'));
for (const b of j.bookmakers || []) for (const m of b.markets) for (const o of m.outcomes) console.log('L|' + [b.key, m.key, o.description || '', o.name, o.point ?? '', o.price, b.key === 'draftkings' ? o.link || '' : ''].join('|'));
