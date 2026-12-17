const FPK = process.env.FANTASYPROS_API_KEY, FP = 'https://api.fantasypros.com/public/v2/json', H = { 'x-api-key': FPK, accept: 'application/json' };
const T = new Set(['DAL', 'PHI', 'POR', 'IND', 'ATL', 'DEN']);
const r = await (await fetch(FP + '/nba/2026/projections?type=daily', { headers: H })).json();
for (const p of r.player || []) if (T.has(p.team_id)) console.log('PN ' + JSON.stringify({ n: p.name, t: p.team_id, min: p.minutes, pts: p.points, reb: p.rebounds, ast: p.assists, th: p.three_points_made, gp: p.games_played }));
