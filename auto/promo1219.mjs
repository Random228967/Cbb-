// Dec 19 one-off: KU@OSU, UNC@UK (CBB), Texas Tech@Miami (CFB or CBB), FCS games. Fanatics boost tokens. ~15-25 credits.
const KEY = process.env.ODDS_API_KEY;
const BK = 'draftkings,fanduel,fanatics,betmgm,williamhill_us,betrivers,espnbet,pinnacle,lowvig,betonlineag';
const want = [[/Kansas Jayhawks/, /Ohio State/], [/North Carolina Tar/, /Kentucky/], [/Texas Tech/, /Miami/]];
for (const sp of ['basketball_ncaab', 'americanfootball_ncaaf']) {
  const r = await fetch(`https://api.the-odds-api.com/v4/sports/${sp}/odds?apiKey=${KEY}&regions=us,us2,eu&markets=h2h,spreads,totals&oddsFormat=american&bookmakers=${BK}&commenceTimeTo=2026-12-20T12:00:00Z`);
  const j = await r.json();
  console.log('SPORT', sp, 'games', j.length, 'left', r.headers.get('x-requests-remaining'));
  for (const g of j) {
    const nm = g.away_team + ' @ ' + g.home_team;
    const hit = want.some(([a, b]) => a.test(nm) && b.test(nm));
    if (sp === 'americanfootball_ncaaf') console.log('CFBGAME', nm, g.commence_time);
    if (!hit) continue;
    console.log('GAME', sp, nm, g.commence_time);
    for (const B of g.bookmakers) for (const m of B.markets) console.log('  ', B.key, m.key, m.outcomes.map((o) => `${o.name}${o.point != null ? ' ' + o.point : ''} ${o.price}`).join(' | '));
  }
}
