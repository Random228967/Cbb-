// One-off audit: are today's open Pinnacle-method picks really offered at DraftKings/FanDuel right now, and how far is SBR's feed from the live books?
import fs from 'node:fs';
const K = process.env.ODDS_API_KEY;
const R = process.env.GITHUB_REPOSITORY;
const led = JSON.parse(fs.readFileSync('ev_pin_ledger.json', 'utf8')).picks.concat(JSON.parse(fs.readFileSync('ev_ledger.json', 'utf8')).picks);
const open = led.filter((p) => p.status === 'OPEN' && new Date(p.commence_time) > Date.now() + 5 * 60e3);
const norm = (x) => String(x || '').toLowerCase().replace(/\(.*?\)/g, ' ').replace(/['’.]/g, '').replace(/&/g, ' and ').replace(/[^a-z0-9 ]/g, ' ').replace(/\b(saint|state|st)\b/g, 'st').replace(/\s+/g, ' ').trim();
const hit = (a, b) => { const x = norm(a), y = norm(b); return x === y || x.startsWith(y + ' ') || y.startsWith(x + ' '); };
const SP = { NCAAB: 'basketball_ncaab', NBA: 'basketball_nba' }, MK = { s: 'spreads', t: 'totals', m: 'h2h' };
const cache = {};
const dec = (o) => (o > 0 ? 1 + o / 100 : 1 + 100 / -o);
for (const p of open) {
  const sp = SP[p.league]; if (!sp) continue;
  const ck = sp + p.mk;
  if (!cache[ck]) { const r = await fetch(`https://api.the-odds-api.com/v4/sports/${sp}/odds/?apiKey=${K}&regions=us&markets=${MK[p.mk]}&bookmakers=draftkings,fanduel&oddsFormat=american`); console.log(ck, 'credits', r.headers.get('x-requests-remaining')); cache[ck] = await r.json(); }
  const [A, H] = p.matchup.split(' @ ');
  const g = cache[ck].find((x) => Math.abs(new Date(x.commence_time) - new Date(p.commence_time)) < 3 * 3600e3 && (hit(x.home_team, H) || hit(x.away_team, A)));
  if (!g) { console.log('NOT FOUND', p.matchup); continue; }
  const team = p.side === 'home' ? g.home_team : g.away_team;
  const rows = [];
  for (const b of g.bookmakers) for (const m of b.markets) for (const o of m.outcomes) {
    if (p.mk === 't' ? o.name.toLowerCase() === p.side : o.name === team) rows.push(`${b.key.slice(0, 2)} ${o.point ?? ''} ${o.price}`);
  }
  const fair = p.pin_close_fair ?? p.fair_p;
  console.log(`${p.fair_src === 'pinnacle' ? 'PIN ' : 'CONS'} ${p.selection.padEnd(30)} logged ${p.book.slice(0, 2)} ${p.price} | live: ${rows.join(', ')} | pin fair now ${fair} (ev at logged price ${(fair * dec(p.price) - 1).toFixed(3)}) cons ${p.cons_ev ?? p.ev}`);
}
