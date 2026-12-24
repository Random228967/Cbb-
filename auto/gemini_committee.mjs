// One-off (Dec 24, user request): NFL points by quarter from ESPN scoreboards, 2016-2026. Free. Never bets.
const jobs = []; for (let y = 2016; y <= 2026; y++) for (let w = 1; w <= 18; w++) jobs.push([y, w]);
const run = async ([y, w]) => { for (let k = 0; k < 3; k++) try { const j = await (await fetch(`https://site.api.espn.com/apis/site/v2/sports/football/nfl/scoreboard?dates=${y}&seasontype=2&week=${w}&limit=50`, { signal: AbortSignal.timeout(20000) })).json();
  for (const e of j.events || []) { const c = e.competitions[0]; if (!e.status?.type?.completed) continue; const h = c.competitors.find((x) => x.homeAway === 'home'), a = c.competitors.find((x) => x.homeAway === 'away'); const L = (t) => (t.linescores || []).map((q) => q.value ?? +q.displayValue).join(',');
    console.log('QQ', e.date.slice(0, 16), a.team.displayName + '|' + h.team.displayName, L(a) + '|' + L(h), a.score + '|' + h.score); } return; } catch (x) { if (k === 2) console.log('ERR', y, w, x.message); } };
while (jobs.length) await Promise.all(jobs.splice(0, 12).map(run));
