// One-off: live DraftKings lines for one event (user-requested, ~8 credits). Never places bets.
const KEY = process.env.ODDS_API_KEY, EV = (process.env.ARGS || '').trim() || 'e57194a2289b9f9bbc6466242a468a0b';
const mk = 'h2h,spreads,totals,alternate_spreads,alternate_totals,player_assists,player_rebounds,player_threes';
const r = await fetch(`https://api.the-odds-api.com/v4/sports/basketball_nba/events/${EV}/odds?apiKey=${KEY}&regions=us&bookmakers=draftkings&markets=${mk}&oddsFormat=american`);
console.log('credits remaining:', r.headers.get('x-requests-remaining'), 'used:', r.headers.get('x-requests-last'));
const d = await r.json();
if (!d.bookmakers) { console.log(JSON.stringify(d).slice(0, 400)); process.exit(0); }
console.log(d.away_team, '@', d.home_team, d.commence_time);
for (const b of d.bookmakers) for (const m of b.markets) {
  console.log('##', m.key, 'updated', m.last_update);
  const rows = m.outcomes.map((o) => `${o.description ? o.description + ' ' : ''}${o.name} ${o.point ?? ''} ${o.price > 0 ? '+' : ''}${o.price}`);
  const keep = /player_/.test(m.key) ? rows.filter((x) => /Harper|Mobley|Vassell|Wembanyama|Castle|Mitchell|Harden|Allen/.test(x)) : rows;
  console.log(keep.join('\n'));
}
