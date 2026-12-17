// Dec 17 (user-requested one-off): data for the two boosts (NBA 30% SGP(x), SF@LAC 30% SGP). ~55 Odds API credits.
const KEY = process.env.ODDS_API_KEY, FPK = process.env.FANTASYPROS_API_KEY, FP = 'https://api.fantasypros.com/public/v2/json', H = { 'x-api-key': FPK, accept: 'application/json' };
const BOOKS = 'draftkings,fanduel,fanatics,betmgm,williamhill_us,betrivers,espnbet,hardrockbet,pinnacle,bovada';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const fpGet = async (p) => { for (let a = 0; a < 3; a++) { const r = await fetch(FP + p, { headers: H }); if (r.status === 429) { await sleep(4000); continue; } return r.ok ? r.json() : null; } return null; };
const NBA_T = new Set(['DAL', 'PHI', 'POR', 'IND', 'ATL', 'DEN']), NFL_T = new Set(['SF', 'LAC']);
const np = await fpGet('/nba/2026/projections?type=daily'); await sleep(1500);
let n = 0; for (const p of (np && np.player) || []) { const t = p.team_id || p.team; if (NBA_T.has(t)) { n++; console.log('PROJNBA ' + JSON.stringify({ name: p.name, team: t, pos: p.position_id, stats: p.stats })); } }
console.log('PROJNBA count', n, 'sample keys', np && np.player && np.player[0] && Object.keys(np.player[0]).join(','));
for (const pos of ['QB', 'RB', 'WR', 'TE']) { const r = await fpGet(`/nfl/2026/projections?position=${pos}&week=15&scoring=PPR`); await sleep(1500); for (const p of (r && r.players) || []) if (NFL_T.has(p.team_id)) console.log('PROJNFL ' + JSON.stringify({ name: p.name, team: p.team_id, pos, stats: p.stats })); }
const nn = await fpGet('/nfl/news?limit=60'); for (const x of ((nn && nn.items) || []).filter((x) => /49ers|Chargers|San Francisco|Los Angeles Chargers/i.test(JSON.stringify(x))).slice(0, 12)) console.log('NEWSNFL ' + String(x.created) + ' ' + x.title);
const bn = await fpGet('/nba/news?limit=60'); await sleep(500); for (const x of ((bn && bn.items) || []).filter((x) => /Mavericks|76ers|Trail Blazers|Pacers|Hawks|Nuggets/i.test(JSON.stringify(x))).slice(0, 25)) console.log('NEWSNBA ' + String(x.created) + ' ' + x.title);
let left = '';
const SPORTS = [
  ['basketball_nba', (g) => NBA_T.has(({ 'Dallas Mavericks': 'DAL', 'Philadelphia 76ers': 'PHI', 'Portland Trail Blazers': 'POR', 'Indiana Pacers': 'IND', 'Atlanta Hawks': 'ATL', 'Denver Nuggets': 'DEN' })[g.home_team]),
    'h2h,spreads,totals,player_points,player_rebounds,player_assists,player_threes,player_points_alternate,player_rebounds_alternate,player_assists_alternate,player_threes_alternate'],
  ['americanfootball_nfl', (g) => /Chargers/.test(g.home_team + g.away_team) && /San Francisco/.test(g.home_team + g.away_team),
    'h2h,spreads,totals,alternate_spreads,alternate_totals,player_pass_yds,player_pass_tds,player_pass_completions,player_rush_yds,player_reception_yds,player_receptions,player_anytime_td,player_rush_attempts,player_pass_yds_alternate,player_rush_yds_alternate,player_reception_yds_alternate,player_receptions_alternate'],
];
for (const [sk, pick, mk] of SPORTS) {
  const ev = await (await fetch(`https://api.the-odds-api.com/v4/sports/${sk}/events?apiKey=${KEY}`)).json();
  for (const g of ev.filter((g) => pick(g) && new Date(g.commence_time).getTime() > Date.now())) {
    const r = await fetch(`https://api.the-odds-api.com/v4/sports/${sk}/events/${g.id}/odds?apiKey=${KEY}&bookmakers=${BOOKS}&markets=${mk}&oddsFormat=american&includeLinks=true&includeSids=true`); left = r.headers.get('x-requests-remaining'); const j = await r.json();
    console.log(`GAME ${sk} | ${g.away_team} @ ${g.home_team} | ${g.commence_time} | cost ${r.headers.get('x-requests-last')}`);
    for (const B of j.bookmakers || []) for (const m of B.markets || []) for (const o of m.outcomes || [])
      console.log('LEG ' + JSON.stringify([sk === 'basketball_nba' ? 'NBA' : 'NFL', `${g.away_team}@${g.home_team}`, m.key, o.description || '', o.name, o.point ?? null, B.key, o.price, B.key === 'draftkings' ? (o.link || m.link || B.link || null) : null]));
  }
}
console.log('END credits left', left);
