// Dec 19: FanDuel 25% profit boost (min +100, max $25, exp 12/22). Sweep FanDuel vs Pinnacle no-vig for every +100-or-longer main-line bet to Dec 22 11:59 PM ET.
const KEY = process.env.ODDS_API_KEY, END = Date.parse('2026-12-23T05:00:00Z'), NOW = Date.now();
const dec = (a) => a > 0 ? 1 + a / 100 : 1 + 100 / -a;
const out = [];
for (const sp of ['basketball_nba', 'americanfootball_nfl', 'basketball_ncaab', 'basketball_wncaab', 'icehockey_nhl', 'americanfootball_ncaaf']) {
  const r = await fetch(`https://api.the-odds-api.com/v4/sports/${sp}/odds/?apiKey=${KEY}&bookmakers=fanduel,pinnacle&markets=h2h,spreads,totals&oddsFormat=american&includeLinks=true&includeSids=true&commenceTimeTo=2026-12-23T05:00:00Z`);
  if (!r.ok) { console.log('ERR', sp, r.status); continue; }
  const j = await r.json(); console.log('left', r.headers.get('x-requests-remaining'), sp, j.length);
  for (const g of j) {
    if (Date.parse(g.commence_time) < NOW || Date.parse(g.commence_time) > END) continue;
    const fd = g.bookmakers.find((b) => b.key === 'fanduel'), pn = g.bookmakers.find((b) => b.key === 'pinnacle');
    if (!fd || !pn) continue;
    for (const m of fd.markets) {
      const pm = pn.markets.find((x) => x.key === m.key); if (!pm) continue;
      for (const o of m.outcomes) {
        const po = pm.outcomes.find((x) => x.name === o.name && (x.point ?? null) === (o.point ?? null)); const opp = pm.outcomes.find((x) => x !== po && (m.key === 'h2h' || Math.abs((x.point ?? 0) + (o.point ?? 0)) < 1e-9 || x.point === o.point));
        if (!po || !opp) continue;
        const a = 1 / dec(po.price), b = 1 / dec(opp.price), p = a / (a + b);
        if (o.price < 100) continue;
        const prof = dec(o.price) - 1, ev = p * prof * 1.25 - (1 - p);
        out.push({ g: `${g.away_team} @ ${g.home_team}`, t: g.commence_time, mk: m.key, sel: `${o.name} ${o.point ?? ''}`.trim(), fd: o.price, p: +p.toFixed(3), ev: +(ev * 100).toFixed(1), link: o.link || m.link || fd.link || null });
      }
    }
  }
}
out.sort((x, y) => y.ev - x.ev);
console.log('SWEEP_TOP_EV'); for (const x of out.slice(0, 25)) console.log(JSON.stringify(x));
console.log('SWEEP_TOP_WINPROB (ev>0)'); for (const x of out.filter((y) => y.ev > 0).sort((a, b) => b.p - a.p).slice(0, 25)) console.log(JSON.stringify(x));
