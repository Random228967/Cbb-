// One-off (Dec 25, user request): Rams-Seahawks anytime TD prices for the FanDuel 30% boost. Never bets.
const O = process.env.ODDS_API_KEY, H = 'https://api.the-odds-api.com/v4/sports/americanfootball_nfl', J = async (u) => { const r = await fetch(u); return [await r.json(), r.headers.get('x-requests-remaining')]; };
const [ev] = await J(`${H}/events?apiKey=${O}&commenceTimeTo=2026-12-26T08:00:00Z`);
for (const e of ev) { console.log('EV', e.away_team, '@', e.home_team, e.commence_time); if (new Date(e.commence_time) < Date.now()) continue;
  const [g, l] = await J(`${H}/events/${e.id}/odds?apiKey=${O}&bookmakers=draftkings,fanduel,pinnacle,betmgm,williamhill_us,betrivers,fanatics,hardrockbet,espnbet,novig&oddsFormat=american&includeLinks=true&markets=player_anytime_td,spreads,totals`); console.log('LEFT', l, g.message || '');
  for (const b of g.bookmakers || []) for (const m of b.markets) for (const o of m.outcomes) console.log('TD ' + JSON.stringify([b.key, m.key, o.name, o.description || '', o.point ?? null, o.price, b.key === 'fanduel' ? o.link : null])); }
const [i] = await J('https://site.api.espn.com/apis/site/v2/sports/football/nfl/injuries');
for (const t of i?.injuries || []) if (/Rams|Seahawks/.test(t.displayName)) for (const p of t.injuries || []) console.log('II', t.displayName, '|', p.athlete?.displayName, p.athlete?.position?.abbreviation, '|', p.status, '|', (p.date || '').slice(0, 16), '|', (p.shortComment || '').slice(0, 170));
