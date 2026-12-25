// One-off (Dec 25, user request): anytime touchdown prices for a FanDuel 30% boost. Never bets. About 3 credits.
const K = process.env.ODDS_API_KEY, H = 'https://api.the-odds-api.com/v4/sports/americanfootball_nfl/events';
const z = await fetch(`${H}?apiKey=${K}&commenceTimeTo=2026-12-26T06:00:00Z`), ev = await z.json(); console.log('LEFT0', z.headers.get('x-requests-remaining'));
if (Number(z.headers.get('x-requests-remaining')) > 3030) for (const g of ev) { if (new Date(g.commence_time) < Date.now()) continue;
  const r = await fetch(`${H}/${g.id}/odds?apiKey=${K}&bookmakers=fanduel,draftkings,betmgm,williamhill_us,betrivers,espnbet,fanatics,novig,prophetx,pinnacle&markets=player_anytime_td&oddsFormat=american&includeLinks=true`), j = await r.json(); console.log('LEFT', r.headers.get('x-requests-remaining'));
  for (const b of j.bookmakers || []) for (const m of b.markets) for (const o of m.outcomes) console.log('TD ' + JSON.stringify([`${g.away_team} @ ${g.home_team}`, o.description, o.name, b.key, o.price, b.key === 'fanduel' ? o.link || null : null])); }
