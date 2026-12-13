// Diagnose the halves/team-totals test: which books return which derivative markets (1 NBA game, 3 credits), and what Pinnacle's own feed offers (free).
const K = process.env.ODDS_API_KEY;
const BOOKS = 'pinnacle,draftkings,fanduel,fanatics,betmgm,williamhill_us,betrivers,espnbet,betonlineag,lowvig';
const ev = await (await fetch(`https://api.the-odds-api.com/v4/sports/basketball_nba/events?apiKey=${K}`)).json();
const g = ev.filter((x) => new Date(x.commence_time) > new Date()).sort((a, b) => new Date(a.commence_time) - new Date(b.commence_time))[0];
console.log('game', g.away_team, '@', g.home_team, g.commence_time);
const r = await fetch(`https://api.the-odds-api.com/v4/sports/basketball_nba/events/${g.id}/odds?apiKey=${K}&bookmakers=${BOOKS}&markets=spreads_h1,totals_h1,team_totals&oddsFormat=american`);
console.log('HTTP', r.status, 'credits used', r.headers.get('x-requests-last'), 'left', r.headers.get('x-requests-remaining'));
const j = await r.json();
for (const b of j.bookmakers || []) console.log(' ', b.key.padEnd(15), (b.markets || []).map((m) => `${m.key}(${m.outcomes.length}: ${m.outcomes.slice(0, 2).map((o) => `${o.description ? o.description + ' ' : ''}${o.name} ${o.point} ${o.price}`).join(' / ')})`).join(' | '));
// Pinnacle's own feed (free): does it post 1st-half and team totals for NBA / NCAA?
const PIN = 'https://guest.api.arcadia.pinnacle.com/0.1', PH = { accept: 'application/json', origin: 'https://www.pinnacle.com', referer: 'https://www.pinnacle.com/', 'user-agent': 'Mozilla/5.0' };
const lgs = await (await fetch(`${PIN}/sports/4/leagues?all=false`, { headers: PH })).json();
for (const name of ['NBA', 'NCAA']) {
  const lg = lgs.find((x) => x.name === name); if (!lg) { console.log('no league', name); continue; }
  const mks = await (await fetch(`${PIN}/leagues/${lg.id}/markets/straight`, { headers: PH })).json();
  const cnt = {}; for (const m of mks) { const k = `${m.type}/period${m.period}${m.side ? '/' + m.side : ''}`; cnt[k] = (cnt[k] || 0) + 1; }
  console.log(`Pinnacle ${name} market counts:`, JSON.stringify(cnt));
  const tt = mks.find((m) => m.type === 'team_total'); if (tt) console.log('  team_total sample', JSON.stringify(tt).slice(0, 400));
  const h1 = mks.find((m) => m.period === 1 && m.type === 'total'); if (h1) console.log('  1H total sample', JSON.stringify(h1).slice(0, 300));
}
