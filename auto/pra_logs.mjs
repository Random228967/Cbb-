// One-off (Dec 29): this season's points+rebounds+assists by game from ESPN (free). ARGS: team abbreviations. Never bets.
const J = async (u) => { try { const r = await fetch(u, { signal: AbortSignal.timeout(20000) }); return r.ok ? await r.json() : null; } catch (e) { return null; } };
const W = /Flagg|Sengun|Avdija|Maxey|Embiid|Acuff|Reaves|Randle|LeBron|Siakam|Adebayo|Harper|Sabonis|Brandon Miller|Castle|Alexander-Walker|Naz Reid|Coward|Herro|Durant|Okongwu|Giddey|Ingram|Ware|Bane|Suggs|Burries|Morant|Edgecombe|Zubac|Boozer|Hartenstein|Antetokounmpo|Gilgeous|Wembanyama|Doncic|Dončić/;
for (const t of 'atl,cha,orl,ind,lac,dal,mia,mem,sa,okc,mil,por,bkn,sac,phi,lal,hou,chi'.split(',')) {
  const j = await J(`https://site.api.espn.com/apis/site/v2/sports/basketball/nba/teams/${t}/roster`); const A = (j?.athletes || []).flatMap((x) => x.items || [x]);
  await Promise.all(A.filter((a) => W.test(a.fullName || a.displayName || '')).map(async (a) => {
    const g = await J(`https://site.web.api.espn.com/apis/common/v3/sports/basketball/nba/athletes/${a.id}/gamelog?season=2027`); if (!g) return console.log('GL', t, a.displayName, 'none');
    const n = g.names || [], ip = n.indexOf('points'), ir = n.indexOf('totalRebounds'), ia = n.indexOf('assists'), im = n.indexOf('minutes'), R = [];
    for (const s of g.seasonTypes || []) if (/regular/i.test(s.displayName || '')) for (const c of s.categories || []) for (const e of c.events || []) if (e.stats) R.push([g.events?.[e.eventId]?.gameDate?.slice(5, 10), +e.stats[im], +e.stats[ip] + +e.stats[ir] + +e.stats[ia]]);
    R.sort((x, y) => (x[0] > '08' ? 0 : 1) - (y[0] > '08' ? 0 : 1) || (x[0] < y[0] ? -1 : 1)); console.log('GL', t, a.displayName, JSON.stringify(R));
  }));
}
