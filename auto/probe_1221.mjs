// one-off (Dec 21): Pinnacle player props? NCAAW sources? two ungraded team totals in ESPN. Free sources only.
const H = { 'user-agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/124.0 Safari/537.36', accept: 'application/json', origin: 'https://www.pinnacle.com', referer: 'https://www.pinnacle.com/' };
const J = async (u, h = H) => { try { const r = await fetch(u, { headers: h }); const t = await r.text(); try { return JSON.parse(t); } catch (e) { console.log('nonjson', r.status, u, t.slice(0, 100)); return null; } } catch (e) { console.log('ERR', u, String(e).slice(0, 100)); return null; } };
const P = 'https://guest.api.arcadia.pinnacle.com/0.1';
for (const sp of [4, 15, 19]) {
  const L = await J(`${P}/sports/${sp}/leagues?all=false`); console.log('sport', sp, (L || []).map((l) => `${l.id}:${l.name}(${l.matchupCount})`).join(' | ').slice(0, 1800));
  for (const l of (L || []).filter((x) => /^(NBA|NFL|NCAA|NHL|NCAA Women|WNCAA|NCAAW)/i.test(x.name))) {
    const M = await J(`${P}/leagues/${l.id}/matchups`); if (!Array.isArray(M)) continue;
    const sps = M.filter((m) => m.type === 'special'); const cat = {}; for (const s of sps) cat[s.special?.category] = (cat[s.special?.category] || 0) + 1;
    console.log(l.name, 'matchups', M.length, 'specials', sps.length, JSON.stringify(cat));
    const pp = sps.filter((s) => /player/i.test(s.special?.category || '')); for (const s of pp.slice(0, 12)) console.log('   ', s.id, s.startTime, s.special.description, s.units, JSON.stringify((s.participants || []).map((x) => [x.id, x.name])), s.parent && JSON.stringify(s.parent.participants?.map((x) => x.name)));
    if (pp.length) { const K = await J(`${P}/leagues/${l.id}/markets/straight`); const ids = new Set(pp.map((s) => s.id)); const km = (K || []).filter((k) => ids.has(k.matchupId)); console.log('   straight markets for props:', km.length, JSON.stringify(km.slice(0, 2)).slice(0, 900)); const k1 = await J(`${P}/matchups/${pp[0].id}/markets/related/straight`); console.log('   one:', JSON.stringify(k1).slice(0, 700)); }
  }
}
for (const d of ['20261220', '20261221']) for (const p of ['ncaaw', 'ncaawb']) { const a = await J(`https://api.actionnetwork.com/web/v2/scoreboard/${p}?bookIds=15,30,68,69,71,75,79,123&date=${d}&periods=event`); console.log('AN', p, d, a && (a.games || []).length, a && JSON.stringify((a.games || [])[0]).slice(0, 200)); if (a && a.games) { let w = 0; const bk = {}; for (const g of a.games) { const m = g.markets || {}; if (Object.keys(m).length) w++; for (const k of Object.keys(m)) bk[k] = (bk[k] || 0) + 1; } console.log('   with odds', w, JSON.stringify(bk)); } }
for (const d of ['20261219', '20261220']) { const e = await J(`https://site.api.espn.com/apis/site/v2/sports/basketball/mens-college-basketball/scoreboard?dates=${d}&limit=500&groups=50`, {}); for (const x of e?.events || []) if (/Syracuse|Lowell/.test(x.name)) { const c = x.competitions[0]; console.log(x.name, x.date, c.status.type.name, c.status.type.completed, JSON.stringify(c.competitors.map((t) => [t.homeAway, t.team.displayName, t.score, t.linescores]))); } }
