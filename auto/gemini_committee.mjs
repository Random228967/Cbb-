// One-off (Dec 24, user request): opening total, Texans-Eagles. Free. Never bets.
const r = await (await fetch('https://sports.core.api.espn.com/v2/sports/football/leagues/nfl/events/401873140/competitions/401873140/odds?limit=50')).json();
for (const i of r.items || []) console.log('OO', i.provider?.name, 'open', JSON.stringify(i.open?.total || null), JSON.stringify(i.open?.under || null).slice(0, 200), 'now', i.overUnder, i.underOdds);
