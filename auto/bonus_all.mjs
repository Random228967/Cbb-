const KEY = process.env.ODDS_API_KEY;
const r = await fetch(`https://api.the-odds-api.com/v4/sports/basketball_nba/odds/?apiKey=${KEY}&regions=us&bookmakers=draftkings&markets=h2h,spreads,totals&oddsFormat=american&includeLinks=true`); const j = await r.json();
for (const g of j) { const m = {}; for (const mk of g.bookmakers?.[0]?.markets || []) m[mk.key] = mk.outcomes.map((o) => `${o.name} ${o.point ?? ''} ${o.price}`).join(' / '); console.log('BA', g.commence_time.slice(11, 16), g.away_team, '@', g.home_team, g.id.slice(0, 8), '|', m.h2h, '|', m.spreads, '|', m.totals); }
console.log('BA credits left', r.headers.get('x-requests-remaining'), 'cost', r.headers.get('x-requests-last'));
