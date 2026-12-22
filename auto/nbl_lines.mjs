// PAPER TEST ONLY (Dec 22 2026, user request): record Australia NBL totals when first posted and near tipoff. No bets, no alerts.
// Events list is free; an odds pull (totals, 3 books) costs 1 credit and only happens when needed. Stops under 3,000 credits.
import fs from 'node:fs';
const KEY = process.env.ODDS_API_KEY, F = 'nbl_lines.json', BASE = 'https://api.the-odds-api.com/v4/sports/basketball_nbl';
const L = fs.existsSync(F) ? JSON.parse(fs.readFileSync(F, 'utf8')) : { games: {}, remaining: null, last_pull: null };
const now = Date.now(), H = 36e5;
const get = async (path) => {
  const r = await fetch(`${BASE}${path}${path.includes('?') ? '&' : '?'}apiKey=${KEY}`);
  if (!r.ok) throw new Error(`odds api ${r.status}`);   // never print the URL: it holds the key
  const rem = r.headers.get('x-requests-remaining'); if (rem !== null && rem !== '') L.remaining = Number(rem);
  return r.json();
};
const events = (await get('/events')).filter((e) => Date.parse(e.commence_time) > now);
const since = L.last_pull ? (now - Date.parse(L.last_pull)) / H : 99;
const unseen = events.some((e) => !L.games[e.id]), closing = events.some((e) => Date.parse(e.commence_time) - now < 1.25 * H);
const wanted = events.length && (closing || (unseen && since >= 2.9) || since >= 5.9);
if (wanted && !(L.remaining !== null && L.remaining <= 3000)) {
  const at = new Date().toISOString();
  for (const e of await get('/odds?bookmakers=draftkings,fanduel,fanatics&markets=totals&oddsFormat=american')) {
    if (Date.parse(e.commence_time) <= now) continue;
    for (const b of e.bookmakers || []) {
      const o = b.markets?.find((m) => m.key === 'totals')?.outcomes || [];
      const ov = o.find((x) => x.name === 'Over'), un = o.find((x) => x.name === 'Under');
      if (!ov || !un) continue;
      const g = (L.games[e.id] ||= { t: e.commence_time, h: e.home_team, a: e.away_team, books: {} });
      g.t = e.commence_time;
      const q = { at, line: ov.point, over: ov.price, under: un.price };
      const s = (g.books[b.key] ||= { first: q }); s.last = q;
    }
  }
  L.last_pull = at;
}
if (process.env.GITHUB_EVENT_NAME === 'push') for (const e of await get('/odds?regions=us,au&markets=totals&oddsFormat=american')) console.log('DIAG', e.home_team, 'v', e.away_team, e.commence_time, e.bookmakers.map((b) => b.key + ':' + b.markets[0]?.outcomes[0]?.point).join(' '));
fs.writeFileSync(F, JSON.stringify(L, null, 1));
console.log(`events ${events.length}, pulled ${!!wanted}, games stored ${Object.keys(L.games).length}, credits left ${L.remaining}`);
