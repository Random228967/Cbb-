const PIN = 'https://guest.api.arcadia.pinnacle.com/0.1', H = { 'user-agent': 'Mozilla/5.0 Chrome/124.0', accept: 'application/json', origin: 'https://www.pinnacle.com', referer: 'https://www.pinnacle.com/' };
const lgs = await (await fetch(`${PIN}/sports/4/leagues?all=false`, { headers: H })).json();
const w = lgs.filter((x) => /women|ncaaw|wnba/i.test(x.name));
console.log('WPIN leagues', JSON.stringify(w.map((x) => [x.id, x.name, x.matchupCount])));
for (const l of w) { const m = await (await fetch(`${PIN}/leagues/${l.id}/matchups`, { headers: H })).json(); console.log('WPIN', l.name, 'games', m.filter((x) => x.type === 'matchup' && !x.parentId).length); }
const t = await (await fetch('https://www.sportsbookreview.com/betting-odds/ncaa-womens-basketball/', { headers: { 'user-agent': 'Mozilla/5.0 Chrome/124.0' } })).text();
const j = t.match(/__NEXT_DATA__" type="application\/json">(.*?)<\/script>/s);
if (j) { const d = JSON.parse(j[1]); const rows = (d.props.pageProps.oddsTables || []).flatMap((x) => x.oddsTableModel.gameRows); const bk = {}; for (const r of rows) for (const o of r.oddsViews || []) if (o) bk[o.sportsbook] = (bk[o.sportsbook] || 0) + 1; console.log('WSBR games', rows.length, JSON.stringify(bk)); } else console.log('WSBR no data, status page len', t.length);
