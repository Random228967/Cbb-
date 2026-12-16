const H = { 'user-agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36', accept: 'application/json' };
const r = await fetch('https://api.actionnetwork.com/web/v2/scoreboard/ncaab?period=game&bookIds=15,30,76,75,123,69,68,972,71,247,79,2988,1006,2894&date=20261216', { headers: H }); const j = await r.json();
const g = j.games.find((x) => Object.keys(x.markets || {}).length > 5);
console.log('SRC game', g.teams.map((t) => `${t.id}:${t.full_name}|${t.display_name}|${t.abbr}|${t.location}`).join(' ;; '), 'home', g.home_team_id, g.start_time, g.status, g.real_status);
const types = {}; for (const [bk, m] of Object.entries(g.markets)) for (const [per, tt] of Object.entries(m)) for (const [t, arr] of Object.entries(tt)) types[`${per}/${t}`] = (types[`${per}/${t}`] || 0) + 1;
console.log('SRC types', JSON.stringify(types));
for (const bk of Object.keys(g.markets)) { const e = g.markets[bk].event || {}; const s = (e.core_bet_type_1_spread || []).map((o) => `${o.side}${o.team_id}:${o.value}@${o.odds}`).join(' '); const m = (e.core_bet_type_2_moneyline || []).map((o) => `${o.side}${o.team_id}@${o.odds}`).join(' '); const t = (e.core_bet_type_3_total || []).map((o) => `${o.side}:${o.value}@${o.odds}`).join(' '); console.log('SRC book', bk, '| S', s, '| M', m, '| T', t); }
console.log('SRC ex', JSON.stringify(Object.values(g.markets)[0].event.core_bet_type_1_spread?.[0] || {}).slice(0, 500));
console.log('SRC score', g.teams.map((t) => t.score ?? ''), JSON.stringify(g.boxscore || g.meta || '').slice(0, 200));
