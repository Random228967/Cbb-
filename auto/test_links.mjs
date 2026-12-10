// One live Odds API call (NCAAB spreads, same 10 books as the app) with includeLinks/includeSids. Prints link coverage + credit cost.
const key = process.env.ODDS_API_KEY; if (!key) { console.log('no key'); process.exit(0); }
const books = 'pinnacle,lowvig,betonlineag,fanduel,draftkings,betmgm,williamhill_us,espnbet,betrivers,bovada';
const u = `https://api.the-odds-api.com/v4/sports/basketball_ncaab/odds/?apiKey=${key}&bookmakers=${books}&markets=spreads&oddsFormat=american&includeLinks=true&includeSids=true`;
const r = await fetch(u); const j = await r.json();
console.log('HTTP', r.status, '| this call cost', r.headers.get('x-requests-last'), 'credit(s) | left', r.headers.get('x-requests-remaining'), '| games', j.length);
const stat = {};
for (const g of j) for (const b of g.bookmakers || []) {
  const s = stat[b.key] ||= { games: 0, eventLink: 0, marketLink: 0, outcomeLink: 0, sampleE: null, sampleO: null };
  s.games++; if (b.link) { s.eventLink++; s.sampleE ||= b.link; }
  for (const m of b.markets || []) { if (m.link) s.marketLink++; for (const o of m.outcomes || []) if (o.link) { s.outcomeLink++; s.sampleO ||= `${o.name} ${o.point} ${o.price} -> ${o.link}`; } }
}
const later = j.filter(g => new Date(g.commence_time) > new Date(Date.now() + 3 * 3600e3)).sort((a, b) => new Date(a.commence_time) - new Date(b.commence_time))[0];
if (later) { console.log('TESTGAME', later.away_team, '@', later.home_team, later.commence_time); for (const b of later.bookmakers.filter(b => ['draftkings', 'fanduel'].includes(b.key))) for (const o of b.markets[0].outcomes) console.log('TESTLINK', b.key, o.name, o.point, o.price, o.link); }
for (const k of ['draftkings', 'fanduel', 'betmgm', 'williamhill_us', 'pinnacle']) { const s = stat[k]; if (!s) { console.log(k, 'not in response'); continue; }
  console.log(`${k}: games ${s.games}, event links ${s.eventLink}, market links ${s.marketLink}, outcome (bet-slip) links ${s.outcomeLink}`);
  console.log('   event e.g.', s.sampleE); console.log('   outcome e.g.', s.sampleO); }
