// One-off: Sabres @ Senators anytime goalscorer, DK vs other books + Pinnacle (Yes/No) -> best use of DK 30% profit boost ($10). Also tries FantasyPros NHL projections.
const K = process.env.ODDS_API_KEY;
const imp = (o) => (o < 0 ? -o / (-o + 100) : 100 / (o + 100)), dec = (o) => (o > 0 ? 1 + o / 100 : 1 + 100 / -o);
const ev = await (await fetch(`https://api.the-odds-api.com/v4/sports/icehockey_nhl/events?apiKey=${K}`)).json();
const g = ev.find((e) => /Sabres/.test(e.away_team + e.home_team) && /Senators/.test(e.away_team + e.home_team));
console.log('game', g?.away_team, '@', g?.home_team, g?.commence_time);
const r = await fetch(`https://api.the-odds-api.com/v4/sports/icehockey_nhl/events/${g.id}/odds?apiKey=${K}&regions=us,eu&markets=player_goal_scorer_anytime&oddsFormat=american`);
console.log('credits used', r.headers.get('x-requests-last'), 'left', r.headers.get('x-requests-remaining'));
const j = await r.json(); const P = {};
for (const b of j.bookmakers || []) for (const m of b.markets) for (const o of m.outcomes) {
  const name = o.description || o.name; const side = /no/i.test(o.name) && o.description ? 'No' : 'Yes';
  (P[name] ||= {})[b.key + (side === 'No' ? ':no' : '')] = o.price;
}
console.log('books:', (j.bookmakers || []).map((b) => b.key).join(','));
const rows = [];
for (const [name, bk] of Object.entries(P)) {
  const dk = bk.draftkings; if (dk == null) continue;
  let fair = null, src = '';
  if (bk.pinnacle != null && bk['pinnacle:no'] != null) { fair = imp(bk.pinnacle) / (imp(bk.pinnacle) + imp(bk['pinnacle:no'])); src = 'pin'; }
  const others = Object.entries(bk).filter(([k]) => !k.includes(':no') && k !== 'draftkings' && k !== 'pinnacle').map(([, v]) => imp(v)).sort((a, b) => a - b);
  const med = others.length ? others[Math.floor(others.length / 2)] : null;
  if (fair == null && med != null && others.length >= 3) { fair = med / 1.12; src = 'med/1.12'; }   // one-sided markets carry ~10-15% margin
  if (fair == null) continue;
  const evPlain = fair * dec(dk) - 1, evBoost = fair * (1 + 1.3 * (dec(dk) - 1)) - 1;
  rows.push({ name, dk, fair, src, n: others.length, evPlain, evBoost, best: Math.max(...Object.entries(bk).filter(([k]) => !k.includes(':no')).map(([, v]) => v)) });
}
rows.sort((a, b) => b.evBoost - a.evBoost);
for (const x of rows.slice(0, 15)) console.log(`${(100 * x.evBoost).toFixed(1).padStart(6)}% boosted ${(100 * x.evPlain).toFixed(1).padStart(6)}% plain  ${x.name.padEnd(24)} DK +${x.dk}  fair ${(100 * x.fair).toFixed(1)}% (${x.src}, ${x.n} books)  best ${x.best}`);
const fp = await fetch('https://api.fantasypros.com/public/v2/json/nhl/projections?week=draft', { headers: { 'x-api-key': process.env.FANTASYPROS_API_KEY } });
console.log('FantasyPros NHL projections HTTP', fp.status, (await fp.text()).slice(0, 200));
