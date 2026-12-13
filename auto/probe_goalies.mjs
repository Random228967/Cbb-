// Probe free sources for confirmed NHL starting goalies.
const UA = { 'user-agent': 'Mozilla/5.0 (research)', accept: 'application/json,text/html' };
const get = async (u, txt) => { try { const r = await fetch(u, { headers: UA }); console.log('GET', r.status, u.slice(0, 100)); return r.ok ? (txt ? await r.text() : await r.json()) : null; } catch (e) { console.log('ERR', u, e.message); return null; } };
const day = new Date(Date.now() - 5 * 3600e3).toISOString().slice(0, 10);
const sb = await get(`https://site.api.espn.com/apis/site/v2/sports/hockey/nhl/scoreboard?dates=${day.replace(/-/g, '')}`);
const ev = (sb?.events || []).find((e) => e.status?.type?.state === 'pre') || sb?.events?.[0];
if (ev) {
  const c = ev.competitions[0];
  console.log('event', ev.name, ev.date, 'state', ev.status?.type?.state);
  console.log('competitor keys', Object.keys(c.competitors[0]).join(','));
  console.log('probables', JSON.stringify(c.competitors.map((x) => x.probables || null)).slice(0, 800));
  const s = await get(`https://site.api.espn.com/apis/site/v2/sports/hockey/nhl/summary?event=${ev.id}`);
  if (s) { console.log('summary keys', Object.keys(s).join(',')); for (const k of ['probables', 'rosters', 'gameInfo', 'boxscore']) if (s[k]) console.log(k, JSON.stringify(s[k]).slice(0, 600)); }
}
const html = await get('https://www.dailyfaceoff.com/starting-goalies/', true);
if (html) {
  const m = html.match(/<script id="__NEXT_DATA__"[^>]*>(.*?)<\/script>/s);
  console.log('dailyfaceoff html', html.length, 'next_data', !!m);
  if (m) { const j = JSON.parse(m[1]); const pp = j.props?.pageProps || {}; console.log('pageProps keys', Object.keys(pp).join(',')); const arr = pp.data || pp.games || pp.startingGoalies || Object.values(pp).find(Array.isArray); console.log('sample', JSON.stringify(arr && arr[0]).slice(0, 1500)); }
}
for (const u of [`https://www.dailyfaceoff.com/api/starting-goalies?date=${day}`, `https://api-web.nhle.com/v1/schedule/${day}`]) {
  const j = await get(u); if (j) console.log(u, JSON.stringify(j).slice(0, 1200));
}
const nhl = await get(`https://api-web.nhle.com/v1/score/${day}`);
if (nhl) { const g = (nhl.games || [])[0]; console.log('nhle score game keys', g && Object.keys(g).join(',')); }
