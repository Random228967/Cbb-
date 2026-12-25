// Free research collector (GitHub Actions -> odds-data branch, research/espn2/<sport>/<YYYYMM>.jsonl.gz).
// One flat record per finished game: teams, scores, venue (indoor), neutral, notes (e.g. "NBA Cup"), TV broadcasts,
// ESPN open/close lines (DraftKings > ESPN BET > Caesars > consensus), and optional extras:
//   summary: NBA officials / NHL goalies (from the game summary)      wind: NFL kickoff wind/temp from Open-Meteo archive
// Env: SPORT=nba|ncaab|nfl|cfb|nhl START=YYYYMMDD END=YYYYMMDD EXTRAS=odds,summary,wind OUT=dir
import fs from 'node:fs';
import zlib from 'node:zlib';

const env = process.env;
const SPORT = env.SPORT, START = env.START, END = env.END, OUT = env.OUT || 'out';
const EXTRAS = new Set((env.EXTRAS || 'odds').split(',').map((s) => s.trim()).filter(Boolean));
const MAP = {
  nba: ['basketball', 'nba', ''], ncaab: ['basketball', 'mens-college-basketball', '&groups=50&limit=500'],
  nfl: ['football', 'nfl', ''], cfb: ['football', 'college-football', '&groups=80&limit=500'], nhl: ['hockey', 'nhl', ''],
};
// Dec 18 fix: files are one per month, so a run covering part of a month used to overwrite the rest of that month on odds-data.
// MERGE_INTO=<odds-data checkout>: merge every OUT/*.jsonl.gz into the same path there (dedupe by sport+id, the new record wins), then exit.
if (env.MERGE_INTO) {
  const walk = (d) => fs.existsSync(d) ? fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => e.isDirectory() ? walk(`${d}/${e.name}`) : [`${d}/${e.name}`]) : [];
  for (const f of walk(OUT).filter((x) => x.endsWith('.jsonl.gz'))) {
    const rel = f.slice(OUT.length).replace(/^\/+/, ''), dst = `${env.MERGE_INTO}/${rel}`, recs = new Map();
    const load = (file) => zlib.gunzipSync(fs.readFileSync(file)).toString().split('\n').filter(Boolean).forEach((l) => { try { const o = JSON.parse(l); recs.set(`${o.sport}|${o.id}`, l); } catch (e) { /* skip bad line */ } });
    if (fs.existsSync(dst)) load(dst);
    load(f);
    fs.mkdirSync(dst.replace(/\/[^/]+$/, ''), { recursive: true });
    fs.writeFileSync(dst, zlib.gzipSync([...recs.values()].join('\n') + '\n'));
    console.log('merged', rel, recs.size, 'records');
  }
  process.exit(0);
}
const [SP, LG, Q] = MAP[SPORT];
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
  return { __error: 'failed' };
}
async function pool(items, n, fn) { let k = 0; await Promise.all(Array.from({ length: n }, async () => { while (k < items.length) { const i = k++; await fn(items[i]); } })); }
const am = (x) => { if (x == null) return null; const s = String(x).trim().replace('+', '').toUpperCase(); if (s === 'EVEN' || s === 'EV') return 100; if (s === 'PK' || s === 'PICK') return 0; const v = Number(s); return Number.isFinite(v) ? v : null; };
function slimOdds(items) {
  if (!Array.isArray(items) || !items.length) return null;
  const order = ['DraftKings', 'ESPN BET', 'Caesars Sportsbook', 'consensus'];
  const full = items.filter((i) => i.homeTeamOdds?.open);
  const poolI = full.length ? full : items;
  let it = null; for (const n of order) { it = poolI.find((i) => (/^draft\s*kings$/i.test(i.provider?.name || '') ? 'DraftKings' : i.provider?.name) === n); if (it) break; }
  it = it || poolI[0];
  const ho = it.homeTeamOdds || {}, ao = it.awayTeamOdds || {}, o = { provider: /^draft\s*kings$/i.test(it.provider?.name || '') ? 'DraftKings' : it.provider?.name || null };   // Dec 25 fix: ESPN now also writes 'Draft Kings'
  for (const k of ['open', 'close']) {
    const hk = ho[k] || {}, ak = ao[k] || {}, tot = it[k] || {};
    o[`${k}_spread`] = am(hk.pointSpread?.american ?? hk.pointSpread?.alternateDisplayValue);
    o[`${k}_spread_price`] = am(hk.spread?.american); o[`${k}_away_spread_price`] = am(ak.spread?.american);
    o[`${k}_ml_home`] = am(hk.moneyLine?.american); o[`${k}_ml_away`] = am(ak.moneyLine?.american);
    o[`${k}_total`] = am(tot.total?.american ?? tot.total?.alternateDisplayValue);
    o[`${k}_over_price`] = am(tot.over?.american); o[`${k}_under_price`] = am(tot.under?.american);
  }
  if (o.close_spread == null && it.spread != null) o.close_spread = Number(it.spread);
  if (o.close_total == null && it.overUnder != null) o.close_total = Number(it.overUnder);
  if (o.close_ml_home == null && ho.moneyLine != null) o.close_ml_home = am(ho.moneyLine);
  if (o.close_ml_away == null && ao.moneyLine != null) o.close_ml_away = am(ao.moneyLine);
  return o;
}
function days(a, b) {
  const out = [], d = new Date(`${a.slice(0, 4)}-${a.slice(4, 6)}-${a.slice(6)}T12:00:00Z`), e = new Date(`${b.slice(0, 4)}-${b.slice(4, 6)}-${b.slice(6)}T12:00:00Z`);
  for (; d <= e; d.setUTCDate(d.getUTCDate() + 1)) {
    const m = d.getUTCMonth() + 1;
    if ((SPORT === 'nfl' || SPORT === 'cfb') && m >= 3 && m <= 7) continue;
    if ((SPORT === 'ncaab') && m >= 5 && m <= 10) continue;
    if ((SPORT === 'nba' || SPORT === 'nhl') && (m === 8 || m === 9)) continue;
    out.push(d.toISOString().slice(0, 10).replace(/-/g, ''));
  }
  return out;
}
const buckets = {}, push = (file, obj) => { (buckets[file] ||= []).push(JSON.stringify(obj)); };
const stats = { games: 0, odds: 0, open: 0, summary: 0, wind: 0, errors: 0 };
const geo = new Map();
async function wind(city, state, iso) {
  const key = `${city}|${state}`;
  if (!geo.has(key)) {
    const g = await getJson(`https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(city)}&count=10&country_code=US`);
    const hit = (g?.results || []).find((r) => !state || (r.admin1 || '').toLowerCase().startsWith(String(state).toLowerCase().slice(0, 4))) || (g?.results || [])[0];
    geo.set(key, hit ? { lat: hit.latitude, lon: hit.longitude } : null);
  }
  const c = geo.get(key); if (!c) return null;
  const day = iso.slice(0, 10);
  const w = await getJson(`https://archive-api.open-meteo.com/v1/archive?latitude=${c.lat}&longitude=${c.lon}&start_date=${day}&end_date=${day}&hourly=wind_speed_10m,wind_gusts_10m,temperature_2m,precipitation&wind_speed_unit=mph&temperature_unit=fahrenheit&timezone=UTC`);
  const h = w?.hourly; if (!h?.time) return null;
  const hr = Number(iso.slice(11, 13)), idx = h.time.findIndex((t) => Number(t.slice(11, 13)) === hr);
  if (idx < 0) return null;
  const avg = (arr) => { const v = [0, 1, 2].map((k) => arr[idx + k]).filter((x) => x != null); return v.length ? v.reduce((s, x) => s + x, 0) / v.length : null; };
  return { wind: avg(h.wind_speed_10m), gust: avg(h.wind_gusts_10m), temp: avg(h.temperature_2m), precip: avg(h.precipitation) };
}
async function doDay(day) {
  const sb = await getJson(`https://site.api.espn.com/apis/site/v2/sports/${SP}/${LG}/scoreboard?dates=${day}${Q}`);
  if (!sb || sb.__http || sb.__error) { stats.errors++; return; }
  const evs = (sb.events || []).filter((e) => e.status?.type?.completed);
  await pool(evs, 5, async (ev) => {
    const c = ev.competitions?.[0] || {};
    const team = (side) => { const x = (c.competitors || []).find((y) => y.homeAway === side) || {}; return { id: x.team?.id, abbr: x.team?.abbreviation, name: x.team?.displayName, score: Number(x.score), rec: (x.records || []).find((r) => r.type === 'total')?.summary || null }; };
    const rec = {
      sport: SPORT, day, id: ev.id, date: ev.date, season: ev.season?.year, stype: ev.season?.type, week: ev.week?.number ?? null,
      neutral: !!c.neutralSite, conf: !!c.conferenceCompetition, indoor: c.venue?.indoor ?? null,
      venue: c.venue ? { name: c.venue.fullName, city: c.venue.address?.city, state: c.venue.address?.state } : null,
      notes: (c.notes || []).map((n) => n.headline).filter(Boolean),
      tv: [...new Set([...(c.broadcasts || []).flatMap((b) => (b.names || []).map((n) => `${b.market}:${n}`)), ...(c.geoBroadcasts || []).map((b) => `${b.market?.type || ''}:${b.media?.shortName || ''}`)])],
      home: team('home'), away: team('away'), odds: null,
    };
    if (EXTRAS.has('odds')) {
      const o = await getJson(`https://sports.core.api.espn.com/v2/sports/${SP}/leagues/${LG}/events/${ev.id}/competitions/${ev.id}/odds?limit=50`);
      rec.odds = slimOdds(o?.items);
      if (!rec.odds && c.odds?.[0]) rec.odds = { provider: c.odds[0].provider?.name || 'scoreboard', close_spread: c.odds[0].spread != null ? Number(c.odds[0].spread) : null, close_total: c.odds[0].overUnder != null ? Number(c.odds[0].overUnder) : null };
      if (rec.odds) stats.odds++; if (rec.odds?.open_spread != null || rec.odds?.open_total != null) stats.open++;
    }
    if (EXTRAS.has('summary')) {
      const s = await getJson(`https://site.api.espn.com/apis/site/v2/sports/${SP}/${LG}/summary?event=${ev.id}`);
      if (s && !s.__http) {
        stats.summary++;
        rec.officials = (s.gameInfo?.officials || []).map((o) => o.displayName || o.fullName).filter(Boolean);
        if (SPORT === 'nhl') rec.goalies = (s.boxscore?.players || []).map((t) => ({ team: t.team?.id, g: ((t.statistics || []).find((x) => /goal/i.test(x.name || '')) || {}).athletes?.map((a) => ({ n: a.athlete?.displayName, id: a.athlete?.id, starter: !!a.starter, stats: a.stats })) || [] }));
      }
    }
    if (EXTRAS.has('wind') && rec.indoor === false && rec.venue?.city) { try { rec.wx = await wind(rec.venue.city, rec.venue.state, ev.date); if (rec.wx) stats.wind++; } catch (e) {} }
    stats.games++;
    push(`research/espn2/${SPORT}/${day.slice(0, 6)}.jsonl`, rec);
    await sleep(80);
  });
}
const list = days(START, END);
console.log(`${SPORT}: ${list.length} days ${START}..${END}, extras ${[...EXTRAS].join(',')}`);
for (const d of list) { await doDay(d); if (d.endsWith('01')) console.log(d, JSON.stringify(stats)); }
console.log('done', JSON.stringify(stats));
for (const [file, lines] of Object.entries(buckets)) {
  const p = `${OUT}/${file}.gz`; fs.mkdirSync(p.replace(/\/[^/]+$/, ''), { recursive: true });
  fs.writeFileSync(p, zlib.gzipSync(lines.join('\n') + '\n'));
}
