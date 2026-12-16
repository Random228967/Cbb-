// One-off audit (Dec 16): compare today's logged picks (feed prices) with The Odds API live DK/FD/Fanatics prices. 3-4 credits.
import fs from 'node:fs';
const KEY = process.env.ODDS_API_KEY; const led = JSON.parse(fs.readFileSync('ev_ledger.json', 'utf8'));
const picks = led.picks.filter((p) => p.status === 'OPEN' && new Date(p.commence_time) > Date.now());
const SP = { NCAAB: 'basketball_ncaab', NBA: 'basketball_nba', NHL: 'icehockey_nhl' }, MK = { s: 'spreads', t: 'totals', m: 'h2h' };
let n = 0, bad = 0, left = '';
for (const [lg, sk] of Object.entries(SP)) for (const [mk, mkey] of Object.entries(MK)) {
  const ps = picks.filter((p) => p.league === lg && p.mk === mk); if (!ps.length) continue;
  const r = await fetch(`https://api.the-odds-api.com/v4/sports/${sk}/odds/?apiKey=${KEY}&markets=${mkey}&bookmakers=draftkings,fanduel,fanatics&oddsFormat=american`); left = r.headers.get('x-requests-remaining'); const j = await r.json();
  for (const p of ps) {
    const ev = (j || []).find((e) => p.matchup && (p.matchup.includes(e.home_team) || p.matchup.includes(e.away_team) || (p.home && e.home_team.includes(String(p.home).split(' ')[0]))));
    const b = ev && (ev.bookmakers || []).find((x) => x.key === p.book); const m = b && (b.markets || [])[0];
    let o = null; if (m) o = (m.outcomes || []).find((x) => (mk === 't' ? x.name.toLowerCase() === p.side : (p.selection || '').includes(x.name.split(' ').slice(0, -1).join(' ') || x.name))); 
    n++; const live = o ? `${o.point ?? ''}@${o.price}` : (ev ? (b ? 'no outcome' : 'book not listing') : 'game not found');
    const same = o && Number(o.price) === Number(p.price) && (o.point == null || Number(o.point) === Number(p.line)); if (!same) bad++;
    console.log(`AUDIT ${same ? 'OK ' : 'DIFF'} ${lg} ${p.selection} ${p.book} feed ${p.line ?? ''}@${p.price} live ${live}`);
  }
}
console.log(`AUDIT total ${n} differing/unverified ${bad} credits left ${left}`);
