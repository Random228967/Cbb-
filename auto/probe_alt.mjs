// one-off kill-check (Dec 14): alternate-spread pricing at DK/FD vs Pinnacle's main line. ~2 credits per event, max 5 events. Delete after use.
const K = process.env.ODDS_API_KEY; const B = 'https://api.the-odds-api.com/v4/sports';
const out = [];
for (const [sp, n] of [['basketball_nba', 3], ['basketball_ncaab', 2]]) {
  const ev = await (await fetch(`${B}/${sp}/events?apiKey=${K}`)).json();
  const now = Date.now();
  const pick = ev.filter((e) => new Date(e.commence_time).getTime() > now + 3600e3).slice(0, n);
  for (const e of pick) {
    const r = await fetch(`${B}/${sp}/events/${e.id}/odds?apiKey=${K}&regions=us,eu&markets=spreads,alternate_spreads&bookmakers=draftkings,fanduel,pinnacle&oddsFormat=american`);
    console.log('credits used/remaining', r.headers.get('x-requests-used'), r.headers.get('x-requests-remaining'), 'last', r.headers.get('x-requests-last'));
    const j = await r.json();
    out.push({ sp, home: j.home_team, away: j.away_team, start: j.commence_time, books: (j.bookmakers || []).map((b) => ({ k: b.key, m: b.markets.map((m) => ({ k: m.key, o: m.outcomes.map((o) => [o.name === j.home_team ? 'H' : 'A', o.point, o.price]) })) })) });
  }
}
console.log('ALT_JSON_START\n' + JSON.stringify(out) + '\nALT_JSON_END');
