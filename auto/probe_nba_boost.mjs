// One-off: tonight's NBA legs at DraftKings through the app's two tests (vs Pinnacle no-vig, vs median of other US books),
// then every 3-game parlay at +300 or longer, scored with the 50% profit boost.
const K = process.env.ODDS_API_KEY;
const imp = (o) => (o < 0 ? -o / (-o + 100) : 100 / (o + 100)), dec = (o) => (o > 0 ? 1 + o / 100 : 1 + 100 / -o);
const med = (a) => { const s = [...a].sort((x, y) => x - y), n = s.length; return n % 2 ? s[(n - 1) / 2] : (s[n / 2 - 1] + s[n / 2]) / 2; };
const B = 'draftkings,pinnacle,fanduel,fanatics,betmgm,williamhill_us,betrivers,espnbet';
const r = await fetch(`https://api.the-odds-api.com/v4/sports/basketball_nba/odds/?apiKey=${K}&markets=h2h,spreads,totals&bookmakers=${B}&oddsFormat=american`);
console.log('credits used', r.headers.get('x-requests-last'), 'left', r.headers.get('x-requests-remaining'));
const fair = (bk, mkey, name, point, slope) => { // no-vig prob of outcome `name` at `point` from one book, line-shifted
  const m = bk.markets.find((x) => x.key === mkey); if (!m) return null;
  const o = m.outcomes.find((x) => x.name === name), q = m.outcomes.find((x) => x.name !== name); if (!o || !q) return null;
  let p = imp(o.price) / (imp(o.price) + imp(q.price));
  if (mkey === 'spreads') { if (o.point == null) return null; p += slope * (point - o.point); }
  if (mkey === 'totals') { if (o.point == null) return null; p += slope * (name === 'Over' ? o.point - point : point - o.point); }
  if (mkey === 'h2h' && point != null) return null;
  return p;
};
const legs = [];
for (const g of await r.json()) {
  const t = new Date(g.commence_time); if (t < new Date() || t.getTime() > Date.parse('2026-12-14T01:30:00Z')) continue; // must settle by 11:59 PM ET
  const dk = g.bookmakers.find((b) => b.key === 'draftkings'), pn = g.bookmakers.find((b) => b.key === 'pinnacle'); if (!dk || !pn) continue;
  for (const m of dk.markets) {
    const slope = m.key === 'spreads' ? 0.030 : 0.022;
    for (const o of m.outcomes) {
      const pP = fair(pn, m.key, o.name, o.point, slope);
      const others = g.bookmakers.filter((b) => !['draftkings', 'pinnacle'].includes(b.key)).map((b) => fair(b, m.key, o.name, o.point, slope)).filter((x) => x != null);
      if (pP == null || others.length < 3) continue;
      const pC = med(others);
      legs.push({ gid: g.id, g: `${g.away_team.split(' ').pop()} @ ${g.home_team.split(' ').pop()} ${t.toLocaleTimeString('en-US', { timeZone: 'America/New_York', hour: 'numeric', minute: '2-digit' })}`,
        leg: `${o.name.split(' ').pop()} ${o.point != null ? (m.key === 'spreads' && o.point > 0 ? '+' : '') + o.point : 'ML'} ${o.price > 0 ? '+' : ''}${o.price}`, d: dec(o.price), pP, pC, evP: pP * dec(o.price) - 1, evC: pC * dec(o.price) - 1 });
    }
  }
}
legs.sort((a, b) => b.evP - a.evP);
console.log('\nLEGS (edge vs Pinnacle | vs other US books | fair win %):');
for (const l of legs.slice(0, 16)) console.log(`${(100 * l.evP).toFixed(1).padStart(6)}% ${(100 * l.evC).toFixed(1).padStart(6)}%  ${(100 * l.pP).toFixed(0).padStart(3)}%  ${l.leg.padEnd(18)} ${l.g}`);
const pool = legs.filter((l) => l.evP > -0.05), out = [];
for (let i = 0; i < pool.length; i++) for (let j = i + 1; j < pool.length; j++) for (let k = j + 1; k < pool.length; k++) {
  const L = [pool[i], pool[j], pool[k]]; if (new Set(L.map((x) => x.gid)).size < 3) continue;
  const D = L.reduce((s, x) => s * x.d, 1); if (D < 4) continue;
  const p = L.reduce((s, x) => s * x.pP, 1), pc = L.reduce((s, x) => s * x.pC, 1), pay = 1 + 1.5 * (D - 1);
  out.push({ L, D, p, ev: p * pay - 1, evc: pc * pay - 1 });
}
const show = (x) => `win ${(100 * x.p).toFixed(1)}%  +${Math.round((x.D - 1) * 100)}  EV ${(100 * x.ev).toFixed(0)}% (vs US books ${(100 * x.evc).toFixed(0)}%)  profit $${Math.round(50 * 1.5 * (x.D - 1))}  ::  ${x.L.map((l) => l.leg + ' [' + l.g + ']').join(' + ')}`;
console.log('\nHIGHEST WIN RATE with EV >= +20% on both tests:');
for (const x of out.filter((x) => x.ev >= 0.2 && x.evc >= 0.2).sort((a, b) => b.p - a.p).slice(0, 8)) console.log(show(x));
console.log('\nHIGHEST EV:');
for (const x of out.sort((a, b) => b.ev - a.ev).slice(0, 4)) console.log(show(x));
