// One-off (Dec 23, user request): how often does an NBA team lead by 10+ and still lose, by pre-game price? ESPN play-by-play, free. Never bets.
const J = async (u) => { for (let i = 0; i < 3; i++) { try { const r = await fetch(u, { signal: AbortSignal.timeout(20000) }); if (r.ok) return await r.json(); } catch (e) {} await new Promise((s) => setTimeout(s, 600)); } return null; };
const B = 'https://site.api.espn.com/apis/site/v2/sports/basketball/nba', ids = [], t0 = Date.now(), days = [];
const add = (a, b) => { for (let d = new Date(a); d <= new Date(b); d = new Date(+d + 864e5)) days.push(d.toISOString().slice(0, 10).replace(/-/g, '')); };
add('2026-10-20', '2026-12-22'); add('2025-10-21', '2026-04-12'); add('2024-10-22', '2025-04-13');
const pool = async (L, n, f) => { let i = 0; await Promise.all(Array.from({ length: n }, async () => { while (i < L.length && Date.now() - t0 < 11.5 * 60e3) await f(L[i++]); })); };
await pool(days, 12, async (d) => { const j = await J(`${B}/scoreboard?dates=${d}&limit=50`); for (const e of j?.events || []) if (e.status?.type?.completed && [2, 5].includes(e.season?.type)) ids.push([d, e.id]); });
ids.sort((a, b) => (a[0] < b[0] ? 1 : -1)); console.log('GAMES', ids.length); let n = 0;
await pool(ids, 14, async ([d, id]) => { const j = await J(`${B}/summary?event=${id}`); if (!j?.plays?.length) return; const pc = (j.pickcenter || []).find((x) => x.spread != null); const c = j.header.competitions[0].competitors, h = c.find((x) => x.homeAway === 'home'), a = c.find((x) => x.homeAway === 'away'); let mh = 0, ma = 0; for (const p of j.plays) { const m = Number(p.homeScore) - Number(p.awayScore); if (m > mh) mh = m; if (-m > ma) ma = -m; }
  n++; console.log('EW ' + [d, id, pc ? pc.spread : '', pc?.homeTeamOdds?.moneyLine ?? '', pc?.awayTeamOdds?.moneyLine ?? '', h.score, a.score, mh, ma].join(',')); });
console.log('DONE', n, Math.round((Date.now() - t0) / 1000));
