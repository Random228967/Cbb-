// one-off probe (Dec 15): which alt markets does each book expose via the Odds API event markets endpoint (1 credit per call)
const K = process.env.ODDS_API_KEY; const N = Number(process.env.ARGS || 5);
const out = [];
for (const sp of ['basketball_ncaab', 'basketball_nba']) {
  const evs = await (await fetch(`https://api.the-odds-api.com/v4/sports/${sp}/events?apiKey=${K}`)).json();
  const soon = evs.filter((e) => new Date(e.commence_time) - Date.now() > 0 && new Date(e.commence_time) - Date.now() < 40 * 3600e3);
  const pick = sp === 'basketball_ncaab'
    ? [...soon.filter((e) => /Duke|New Mexico St/.test(e.home_team)), ...soon.filter((e) => !/Duke|New Mexico St/.test(e.home_team)).slice(0, 2)]
    : soon.slice(0, 1);
  for (const e of pick.slice(0, sp === 'basketball_ncaab' ? 4 : 1)) {
    const r = await fetch(`https://api.the-odds-api.com/v4/sports/${sp}/events/${e.id}/markets?apiKey=${K}&bookmakers=fanduel,draftkings,fanatics,pinnacle`);
    const j = await r.json();
    console.log(sp, e.away_team, '@', e.home_team, e.commence_time, 'cost', r.headers.get('x-requests-last'), 'left', r.headers.get('x-requests-remaining'));
    for (const b of j.bookmakers || []) console.log('   ', b.key, (b.markets || []).map((m) => m.key).join(','));
  }
}
