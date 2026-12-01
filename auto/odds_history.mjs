// Free historical NCAAB odds collector (runs in GitHub Actions; output goes to the odds-data branch).
// Sources (public JSON feeds the sites' own pages use):
//   espn : scoreboard for games + scores, then the core API odds for each game (open / close / current lines).
//   an   : Action Network scoreboard by date (per-book odds incl. opening line).
// Env: START=YYYYMMDD END=YYYYMMDD SOURCES=espn,an EVERY=1 (sample every Nth day) OUT=dir
import fs from 'node:fs';
import zlib from 'node:zlib';

const env = process.env;
const START = env.START, END = env.END, EVERY = Math.max(1, Number(env.EVERY || 1));
const SOURCES = (env.SOURCES || 'espn,an').split(',').map((s) => s.trim());
const OUT = env.OUT || 'out';
const UA = { 'User-Agent': 'Mozilla/5.0 (research; personal betting model)', Accept: 'application/json' };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function getJson(url, tries = 3) {
  for (let i = 0; i < tries; i++) {
    try {
      const r = await fetch(url, { headers: UA });
      if (r.status === 404) return null;
      if (r.ok) return await r.json();
      if (r.status === 429 || r.status >= 500) { await sleep(1500 * (i + 1)); continue; }
      return { __http: r.status };
    } catch (e) { await sleep(1000 * (i + 1)); }
  }
  return { __error: 'failed', url };
}

function days(a, b) {
  const out = [], d = new Date(`${a.slice(0, 4)}-${a.slice(4, 6)}-${a.slice(6)}T12:00:00Z`), e = new Date(`${b.slice(0, 4)}-${b.slice(4, 6)}-${b.slice(6)}T12:00:00Z`);
  for (let i = 0; d <= e; i++, d.setUTCDate(d.getUTCDate() + 1)) if (i % EVERY === 0) out.push(d.toISOString().slice(0, 10).replace(/-/g, ''));
  return out;
}

async function pool(items, n, fn) {
  const res = new Array(items.length); let k = 0;
  await Promise.all(Array.from({ length: n }, async () => { while (k < items.length) { const i = k++; res[i] = await fn(items[i]); } }));
  return res;
}

const buckets = {};   // file -> lines
const push = (file, obj) => { (buckets[file] ||= []).push(JSON.stringify(obj)); };
const stats = { espn_games: 0, espn_with_odds: 0, espn_with_open: 0, an_games: 0, an_with_odds: 0, errors: 0 };

async function espnDay(day) {
  const sb = await getJson(`https://site.api.espn.com/apis/site/v2/sports/basketball/mens-college-basketball/scoreboard?dates=${day}&groups=50&limit=500`);
  if (!sb || sb.__http || sb.__error) { stats.errors++; return; }
  const evs = (sb.events || []).filter((e) => e.status?.type?.completed);
  await pool(evs, 4, async (ev) => {
    const comp = ev.competitions?.[0] || {};
    const team = (side) => { const c = (comp.competitors || []).find((x) => x.homeAway === side) || {}; return { id: c.team?.id, name: c.team?.displayName, loc: c.team?.location, score: Number(c.score) }; };
    const odds = await getJson(`https://sports.core.api.espn.com/v2/sports/basketball/leagues/mens-college-basketball/events/${ev.id}/competitions/${ev.id}/odds?limit=50`);
    const items = (odds && Array.isArray(odds.items)) ? odds.items : [];
    stats.espn_games++; if (items.length) stats.espn_with_odds++;
    if (items.some((it) => it.open || it.homeTeamOdds?.open || it.awayTeamOdds?.open)) stats.espn_with_open++;
    push(`espn/${day.slice(0, 6)}.jsonl`, { day, id: ev.id, date: ev.date, neutral: !!comp.neutralSite, conf: !!comp.conferenceCompetition, home: team('home'), away: team('away'), odds: items, err: odds?.__http || odds?.__error || null });
    await sleep(120);
  });
}

async function anDay(day) {
  const j = await getJson(`https://api.actionnetwork.com/web/v1/scoreboard/ncaab?period=game&division=D1&date=${day}&bookIds=15,30,68,69,71,75,79,123,247,972,973,974`);
  if (!j || j.__http || j.__error) { stats.errors++; push(`an/${day.slice(0, 6)}.jsonl`, { day, err: j }); return; }
  for (const g of j.games || []) {
    stats.an_games++; if ((g.odds || []).length) stats.an_with_odds++;
    push(`an/${day.slice(0, 6)}.jsonl`, { day, id: g.id, start: g.start_time, status: g.status, home_id: g.home_team_id, away_id: g.away_team_id, teams: (g.teams || []).map((t) => ({ id: t.id, name: t.full_name, abbr: t.abbr })), boxscore: g.boxscore || null, odds: g.odds || [] });
  }
}

const list = days(START, END);
console.log(`Collecting ${list.length} days ${START}..${END} (every ${EVERY}) from ${SOURCES.join('+')}`);
for (const day of list) {
  if (SOURCES.includes('espn')) await espnDay(day);
  if (SOURCES.includes('an')) { await anDay(day); await sleep(400); }
  process.stdout.write(`${day} `);
}
console.log('\n' + JSON.stringify(stats));
for (const [file, lines] of Object.entries(buckets)) {
  const p = `${OUT}/${file}.gz`; fs.mkdirSync(p.replace(/\/[^/]+$/, ''), { recursive: true });
  let prev = '';
  if (fs.existsSync(p)) prev = zlib.gunzipSync(fs.readFileSync(p)).toString();
  // de-duplicate by day+id so reruns overwrite instead of doubling
  const map = new Map();
  for (const l of (prev ? prev.split('\n') : []).concat(lines)) { if (!l) continue; try { const o = JSON.parse(l); map.set(`${o.day}|${o.id}`, l); } catch {} }
  fs.writeFileSync(p, zlib.gzipSync([...map.values()].join('\n')));
}
fs.writeFileSync(`${OUT}/last_run_${START}_${END}.json`, JSON.stringify({ START, END, EVERY, SOURCES, stats, at: new Date().toISOString() }, null, 1));
