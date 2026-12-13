// One-off: every book's current line for one NCAAB game (team name in HIST), Pinnacle no-vig, and each book's edge vs Pinnacle.
const K = process.env.ODDS_API_KEY, Q = (process.env.HIST || 'Radford').toLowerCase();
const BOOKS = 'draftkings,fanduel,fanatics,betmgm,williamhill_us,betrivers,espnbet,pinnacle';
const imp = (o) => (o < 0 ? -o / (-o + 100) : 100 / (o + 100)), dec = (o) => (o > 0 ? 1 + o / 100 : 1 + 100 / -o);
for (const mk of ['totals', 'spreads']) {
  const r = await fetch(`https://api.the-odds-api.com/v4/sports/basketball_ncaab/odds/?apiKey=${K}&markets=${mk}&bookmakers=${BOOKS}&oddsFormat=american`);
  console.log(`\n${mk}: HTTP ${r.status} credits used ${r.headers.get('x-requests-last')} left ${r.headers.get('x-requests-remaining')}`);
  const g = (await r.json()).find((x) => (x.home_team + ' ' + x.away_team).toLowerCase().includes(Q));
  if (!g) { console.log('game not found'); continue; }
  console.log(g.away_team, '@', g.home_team, g.commence_time, 'books:', g.bookmakers.map((b) => b.key).join(','));
  const row = {};
  for (const b of g.bookmakers) { const m = b.markets.find((x) => x.key === mk); if (m) row[b.key] = { at: m.last_update, o: m.outcomes.map((o) => `${o.name} ${o.point} ${o.price > 0 ? '+' : ''}${o.price}`).join(' / '), out: m.outcomes }; }
  for (const [k, v] of Object.entries(row)) console.log(' ', k.padEnd(15), v.o, ' (updated', v.at.slice(11, 19) + 'Z)');
  if (mk === 'totals' && row.pinnacle) {
    const po = row.pinnacle.out, ov = po.find((o) => o.name === 'Over'), un = po.find((o) => o.name === 'Under');
    const pU = imp(un.price) / (imp(un.price) + imp(ov.price)), L = un.point;
    console.log(`  Pinnacle no-vig: Under ${L} ${(100 * pU).toFixed(1)}%`);
    for (const [k, v] of Object.entries(row)) { if (k === 'pinnacle') continue; const u = v.out.find((o) => o.name === 'Under'), o = v.out.find((o) => o.name === 'Over');
      const pu = pU + 0.026 * (u.point - L), po2 = 1 - pU + 0.026 * (L - o.point);
      console.log(`   ${k.padEnd(15)} Under ${u.point} ${u.price}: ${(100 * (pu * dec(u.price) - 1)).toFixed(1)}% | Over ${o.point} ${o.price}: ${(100 * (po2 * dec(o.price) - 1)).toFixed(1)}%`); }
  }
}
