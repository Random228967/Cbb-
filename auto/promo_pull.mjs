// One-off (Dec 29, user request): legs for the Dec 29-30 boosts. ARGS: "list" (free) | "nba Hawks,Pacers" (3 + ~6 a game) | "cfb" (~12). Read with research/model_study/boost_legs.py. Never bets.
import { ODDS_API_KEY as K, oddsOff } from './odds_switch.mjs';
import { PROP_FLOOR } from './credits.mjs';
const [mode, pick] = (process.env.ARGS || 'list').split(' '), BK = 'draftkings,fanduel,pinnacle,betmgm,williamhill_us,betrivers,espnbet,fanatics,hardrockbet,ballybet', A = 'https://api.the-odds-api.com/v4/sports/';
const J = async (p) => { const r = await fetch(`${A}${p}${p.includes('?') ? '&' : '?'}apiKey=${K}`), left = r.headers.get('x-requests-remaining'); console.log('XX', p.split('?')[0], r.status, 'left', left, 'cost', r.headers.get('x-requests-last')); return [await r.json(), Number(left)]; };
const sp = mode === 'cfb' ? 'americanfootball_ncaaf' : 'basketball_nba', [ev, left] = await J(`${sp}/events`);
const now = Date.now(), soon = ev.filter((g) => Date.parse(g.commence_time) > now + 10 * 60e3 && Date.parse(g.commence_time) < now + 40 * 3600e3);
for (const g of soon) console.log('EV', g.commence_time, g.away_team, '@', g.home_team, g.id);
if (mode !== 'list') {
  if (oddsOff || !(left > PROP_FLOOR + 60)) { console.log('XX stop: credits', left, 'floor', PROP_FLOOR); process.exit(0); }
  const T = soon.filter((g) => mode === 'cfb' ? /Miami Hurricanes/.test(g.away_team + g.home_team) && /Utah/.test(g.away_team + g.home_team) : (pick || ' ').split(',').map((x) => x || ' ').some((n) => (g.away_team + g.home_team).includes(n)));
  const MK = mode === 'pra' ? 'player_points_rebounds_assists' : mode === 'cfb' ? 'h2h,spreads,totals,alternate_spreads,alternate_totals,team_totals,player_pass_yds,player_rush_yds,player_reception_yds,player_receptions,player_pass_tds,player_anytime_td' : 'h2h,spreads,totals,alternate_spreads,alternate_totals,player_points,player_rebounds,player_assists,player_threes';
  const out = [];
  for (const g of T.slice(0, 10)) {
    const [e] = await J(`${sp}/events/${g.id}/odds?markets=${MK}&bookmakers=${BK}&oddsFormat=american&includeLinks=true`), m = {};
    for (const b of e.bookmakers || []) for (const k of b.markets) for (const o of k.outcomes) { const mk = k.key.replace('alternate_', ''); const kk = [mk, o.description || '', mk === 'spreads' ? o.name : '', o.point ?? '', mk !== 'spreads' ? o.name : ''].join('|'); (m[kk] ||= {})[b.key] = [o.price, o.link || k.link || b.link || null]; }
    out.push({ g: `${g.away_team} @ ${g.home_team}`, h: g.home_team, a: g.away_team, t: g.commence_time, m });
  }
  const z = (await import('node:zlib')).gzipSync(JSON.stringify(out)).toString('base64'); for (let i = 0; i < z.length; i += 8000) console.log('ZZ' + String(i / 8000).padStart(4, '0') + z.slice(i, i + 8000));
}
if (mode !== 'cfb') { const inj = await (await fetch('https://site.api.espn.com/apis/site/v2/sports/basketball/nba/injuries')).json(), W = soon.map((g) => g.away_team + g.home_team).join('|'); for (const t of inj.injuries || []) if (W.includes(t.displayName)) for (const p of t.injuries || []) console.log('II', t.displayName, '|', p.athlete?.displayName, '|', p.status, '|', (p.shortComment || '').slice(0, 130)); }
