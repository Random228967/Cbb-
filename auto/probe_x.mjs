const r = await fetch('https://site.api.espn.com/apis/site/v2/sports/basketball/nba/scoreboard', { headers: { Origin: 'https://random228967.github.io' } });
console.log('PG scoreboard', r.status, 'ACAO=', r.headers.get('access-control-allow-origin'));
const j = await r.json(); const ev = j.events.find((e) => /Celtics/.test(e.name) && /Spurs/.test(e.name));
console.log('PG event', ev && ev.id, ev && ev.status.type.detail);
const s = await fetch('https://site.api.espn.com/apis/site/v2/sports/basketball/nba/summary?event=' + ev.id, { headers: { Origin: 'https://random228967.github.io' } });
console.log('PG summary', s.status, 'ACAO=', s.headers.get('access-control-allow-origin'));
const sj = await s.json(); const t = sj.boxscore?.players?.[0];
console.log('PG labels', JSON.stringify(t?.statistics?.[0]?.labels), 'n athletes', t?.statistics?.[0]?.athletes?.length, JSON.stringify(t?.statistics?.[0]?.athletes?.[0]).slice(0, 300));
console.log('PG status', JSON.stringify(sj.header?.competitions?.[0]?.status).slice(0, 300));
