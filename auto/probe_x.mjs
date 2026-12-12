const k = process.env.ODDS_API_KEY;
const r = await fetch(`https://api.the-odds-api.com/v4/sports/basketball_ncaab/odds/?apiKey=${k}&regions=us,eu&markets=h2h,spreads,totals&bookmakers=draftkings,fanduel,betmgm,pinnacle,betonlineag,lowvig,betrivers&oddsFormat=american`);
console.log('PG credits', r.headers.get('x-requests-remaining'));
const want = [['Louisville', 'Kentucky'], ["St. John's", 'Alabama'], ['Miami', 'Texas'], ['Kansas', 'UConn']];
const out = [];
for (const g of await r.json()) {
  const n = g.home_team + ' | ' + g.away_team;
  if (!want.some(([a, b]) => n.includes(a) && n.includes(b) && !/Miami \(OH\)|Texas (A&M|Tech|State|Southern)|UTEP|UT /.test(n))) continue;
  out.push({ g: g.away_team + ' @ ' + g.home_team, t: g.commence_time, b: g.bookmakers.map((b) => ({ k: b.key, m: b.markets.map((m) => ({ k: m.key, o: m.outcomes.map((o) => [o.name, o.point, o.price]) })) })) });
}
const s = JSON.stringify(out); for (let i = 0; i < s.length; i += 900) console.log('PGD' + String(i / 900).padStart(4, '0') + ' ' + s.slice(i, i + 900));
