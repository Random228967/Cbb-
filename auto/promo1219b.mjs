// Dec 19: FanDuel bet-slip links for the 3 boost picks. ~6 credits.
const KEY = process.env.ODDS_API_KEY;
for (const [sp, re] of [['basketball_ncaab', /Kentucky Wildcats/], ['americanfootball_ncaaf', /Texas Tech/]]) {
  const ev = await (await fetch(`https://api.the-odds-api.com/v4/sports/${sp}/events?apiKey=${KEY}`)).json();
  const g = ev.find((x) => re.test(x.home_team + x.away_team) && (sp !== 'basketball_ncaab' || /North Carolina Tar/.test(x.home_team + x.away_team)));
  if (!g) { console.log('NOGAME', sp); continue; }
  const r = await fetch(`https://api.the-odds-api.com/v4/sports/${sp}/events/${g.id}/odds?apiKey=${KEY}&bookmakers=fanduel&markets=h2h,spreads,totals&oddsFormat=american&includeLinks=true&includeSids=true`);
  const j = await r.json();
  for (const B of j.bookmakers || []) for (const m of B.markets || []) for (const o of m.outcomes || []) console.log('LINK', JSON.stringify([sp, m.key, o.name, o.point, o.price, o.link || m.link || B.link || null]));
  console.log('left', r.headers.get('x-requests-remaining'));
}
