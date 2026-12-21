// Dec 20 evening: has Pinnacle posted lines yet? Counts Pinnacle markets per sport (h2h/spreads/totals). ~1 credit per sport.
const KEY = process.env.ODDS_API_KEY;
for (const sport of ['basketball_ncaab', 'americanfootball_nfl', 'basketball_nba']) {
  const r = await fetch(`https://api.the-odds-api.com/v4/sports/${sport}/odds/?apiKey=${KEY}&bookmakers=pinnacle&markets=h2h&oddsFormat=american`);
  const left = r.headers.get('x-requests-remaining');
  const j = r.ok ? await r.json() : [];
  const withPin = (Array.isArray(j) ? j : []).filter((g) => (g.bookmakers || []).some((b) => b.key === 'pinnacle'));
  console.log('PIN ' + JSON.stringify([sport, (j || []).length, withPin.length, withPin.slice(0, 4).map((g) => g.commence_time.slice(0, 16) + ' ' + g.away_team + ' @ ' + g.home_team), 'left ' + left]));
}
