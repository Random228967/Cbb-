// TEST-ONLY data collector (Dec 14 2026). Never bets, never alerts, uses no Odds API credits.
// Purpose: a proprietary book-by-book price TIMELINE so we can map latency (how many minutes each book takes to follow a Pinnacle move,
// by league x market x hour) and how long a +EV price stays up. Our scanner only keeps Pinnacle open/close; this keeps every change.
// Sources (both free, same ones the scanner reads): SportsbookReview odds boards (8 US books' current lines) + Pinnacle's public guest API
// (lines + max stake). Writes only changes ("ticks"), plus a full keyframe on the first pass of each chunk.
// Output: JSON lines to OUT (default /tmp/ticks.jsonl); the workflow gzips and commits them to the odds-data branch under ticks/.
//   {"m":"sbr"|"pin", g, lg, home, away, start}                         game metadata (once per chunk)
//   {"t":unix_s, "s":"sbr"|"pin", g, b, k, v, lim?}                       price change. k: s=[home line,hp,ap] m=[hp,ap] t=[total,op,up]; s1/t1 = 1st-half spread/total (NCAAB, NBA)
//   {"t":unix_s, "s":"inj", g:team, b:player, k:league, v:[status, date, comment]}   ESPN injury report change (Dec 15; every 3rd pass)
// Env: MINUTES (chunk length, default 60), PASS_SEC (default 300), OUT.
import fs from 'node:fs';
const env = process.env;
const MINUTES = Number(env.MINUTES || 60), PASS_SEC = Number(env.PASS_SEC || 180), OUT = env.OUT || '/tmp/ticks.jsonl';
const UA = { 'user-agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36', accept: 'text/html' };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const okP = (p) => Number.isFinite(p) && Math.abs(p) >= 100 && Math.abs(p) <= 5000;
const SPORTS = { 'ncaa-basketball': 'NCAAB', 'nba-basketball': 'NBA', 'nhl-hockey': 'NHL', 'nfl-football': 'NFL' };
const PAGES = { s: '', m: 'money-line/full-game/', t: 'totals/full-game/', s1: 'pointspread/1st-half/', t1: 'totals/1st-half/' };
// 1st-half boards (added Dec 14): SBR's HISTORICAL 1H 'current' lines turned out to be in-game lines, so a pregame 1H timeline only exists if we record it.
const H1 = new Set(['ncaa-basketball', 'nba-basketball']);
const PIN = 'https://guest.api.arcadia.pinnacle.com/0.1';
const PIN_HDR = { 'user-agent': UA['user-agent'], accept: 'application/json', origin: 'https://www.pinnacle.com', referer: 'https://www.pinnacle.com/' };
const PIN_LEAGUE = { 'ncaa-basketball': [4, 'NCAA'], 'nba-basketball': [4, 'NBA'], 'nfl-football': [15, 'NFL'], 'nhl-hockey': [19, 'NHL'] };
const etDay = (d = new Date()) => new Date(d.toLocaleString('en-US', { timeZone: 'America/New_York' })).toISOString().slice(0, 10);

const out = fs.createWriteStream(OUT, { flags: 'a' });
const emit = (o) => out.write(JSON.stringify(o) + '\n');
const last = new Map(), seen = new Set();
// Dec 18: injury reports were re-emitted in full every chunk (~16k lines/day, nearly all unchanged). Keep their last state across the
// chunks of one workflow job in /tmp so only real changes are written (a new job still starts with one full snapshot).
const INJ_STATE = '/tmp/tick_inj_state.json';
try { for (const [k, v] of Object.entries(JSON.parse(fs.readFileSync(INJ_STATE, 'utf8')))) last.set(k, v); } catch (e) { /* first chunk of the job */ }
let nTicks = 0;
function tick(s, g, b, k, v, lim) {
  const key = `${s}|${g}|${b}|${k}`, val = JSON.stringify([v, lim ?? null]);
  if (last.get(key) === val) return;
  last.set(key, val); nTicks++;
  const o = { t: Math.round(Date.now() / 1000), s, g, b, k, v }; if (lim != null) o.lim = lim; emit(o);
}
function meta(m, g, lg, home, away, start) { const k = m + g; if (seen.has(k)) return; seen.add(k); emit({ m, g, lg, home, away, start }); }

async function sbr(sport) {
  const lg = SPORTS[sport], now = Date.now();
  // Dec 15: after 5 PM ET also record TOMORROW's board (evening AGREE alerts are often for next-day games; those had no SBR timeline)
  const etH = Number(new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', hour: 'numeric', hourCycle: 'h23' }).format(new Date()));
  const days = [etDay(), ...(etH >= 17 ? [etDay(new Date(Date.now() + 24 * 3600e3))] : [])];
  for (const day of days) for (const kind of ['s', 'm', 't', ...(H1.has(sport) ? ['s1', 't1'] : [])]) {
    let rows = null;
    for (let a = 0; a < 2 && rows == null; a++) {
      try {
        const r = await fetch(`https://www.sportsbookreview.com/betting-odds/${sport}/${PAGES[kind]}?date=${day}`, { headers: UA });
        if (r.status === 404) rows = [];
        else if (r.ok) {
          const m = (await r.text()).match(/<script id="__NEXT_DATA__" type="application\/json">(.*?)<\/script>/s);
          rows = m ? (JSON.parse(m[1]).props?.pageProps?.oddsTables || []).flatMap((t) => t?.oddsTableModel?.gameRows || []) : [];
        }
      } catch (e) { /* retry */ }
      if (rows == null) await sleep(3000);
    }
    await sleep(1500);
    for (const g of rows || []) {
      const v = g.gameView || {}; if (!v.gameId || !v.startDate || new Date(v.startDate).getTime() <= now) continue;   // pre-game only
      const gid = String(v.gameId);
      meta('sbr', gid, lg, v.homeTeam?.fullName || v.homeTeam?.name, v.awayTeam?.fullName || v.awayTeam?.name, v.startDate);
      for (const o of g.oddsViews || []) {
        const c = o?.currentLine; if (!o?.sportsbook || !c) continue;
        const b = o.sportsbook;
        if (kind === 's' && Number.isFinite(c.homeSpread) && okP(c.homeOdds) && okP(c.awayOdds)) tick('sbr', gid, b, 's', [c.homeSpread, c.homeOdds, c.awayOdds]);
        if (kind === 'm' && okP(c.homeOdds) && okP(c.awayOdds)) tick('sbr', gid, b, 'm', [c.homeOdds, c.awayOdds]);
        if (kind === 't' && Number.isFinite(c.total) && okP(c.overOdds) && okP(c.underOdds)) tick('sbr', gid, b, 't', [c.total, c.overOdds, c.underOdds]);
        if (kind === 's1' && Number.isFinite(c.homeSpread) && okP(c.homeOdds) && okP(c.awayOdds)) tick('sbr', gid, b, 's1', [c.homeSpread, c.homeOdds, c.awayOdds]);
        if (kind === 't1' && Number.isFinite(c.total) && okP(c.overOdds) && okP(c.underOdds)) tick('sbr', gid, b, 't1', [c.total, c.overOdds, c.underOdds]);
      }
    }
  }
}
// Dec 18: SportsbookReview's boards went empty for NCAAB/NBA/NHL on Dec 16 (only NFL left), so the US-book timeline stopped.
// Action Network's public scoreboard (same source as the scanner's fallback) is recorded every pass as well. Ticks keep s:'sbr' so the
// analysis scripts work unchanged; the game id is 'an<id>' (provenance). Fanatics is left out (Dec 16 audit: its prices on this feed are stale).
const AN_LEAGUE = { 'ncaa-basketball': 'ncaab', 'nba-basketball': 'nba', 'nhl-hockey': 'nhl', 'nfl-football': 'nfl', 'womens-college': 'ncaaw' };   // Jan 1 2027: women's college too (BetMGM and BetRivers against his books, his request)
const AN_BOOK = { 68: 'draftkings', 1997: 'draftkings', 1968: 'fanduel', 69: 'fanduel', 1368: 'betmgm', 75: 'betmgm', 1969: 'caesars', 123: 'caesars', 1964: 'bet_rivers_co', 71: 'bet_rivers_co', 79: 'bet365' };
const AN_PREF = [68, 1968, 69, 1368, 75, 1969, 123, 1964, 71, 79];
let anLogged = 0;
async function an(sport) {
  const lg = SPORTS[sport] || 'NCAAW', now = Date.now();
  const etH = Number(new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', hour: 'numeric', hourCycle: 'h23' }).format(new Date()));
  const days = [etDay(), ...(etH >= 17 ? [etDay(new Date(Date.now() + 24 * 3600e3))] : [])].map((d) => d.replace(/-/g, ''));
  for (const day of days) {
    let j = null;
    for (let a = 0; a < 2 && !j; a++) {
      try { const r = await fetch(`https://api.actionnetwork.com/web/v2/scoreboard/${AN_LEAGUE[sport]}?period=game&bookIds=${AN_PREF.join(',')}&date=${day}`, { headers: { ...UA, accept: 'application/json' } }); if (r.ok) j = await r.json(); } catch (e) { /* retry */ }
      if (!j) await sleep(2000);
    }
    let n = 0;
    for (const g of j?.games || []) {
      if (!g.start_time || new Date(g.start_time).getTime() <= now) continue;   // pre-game only
      const hm = (g.teams || []).find((t) => t.id === g.home_team_id), aw = (g.teams || []).find((t) => t.id === g.away_team_id); if (!hm || !aw) continue;
      const gid = 'an' + g.id; meta('sbr', gid, lg, hm.full_name, aw.full_name, g.start_time); n++;
      const byBook = {};
      for (const [bid, m] of Object.entries(g.markets || {})) { const nm = AN_BOOK[bid]; if (!nm || !m.event) continue; const rank = AN_PREF.indexOf(Number(bid)); if (!byBook[nm] || rank < byBook[nm][0]) byBook[nm] = [rank, m.event]; }
      for (const [nm, [, e]] of Object.entries(byBook)) {
        const ok = (o) => o && okP(o.odds) && o.line_status !== 'suspended';
        const sh = (e.spread || []).find((o) => o.side === 'home' && ok(o)), sa = (e.spread || []).find((o) => o.side === 'away' && ok(o));
        if (sh && sa && Number.isFinite(sh.value)) tick('sbr', gid, nm, 's', [sh.value, sh.odds, sa.odds]);
        const mh = (e.moneyline || []).find((o) => o.side === 'home' && ok(o)), ma = (e.moneyline || []).find((o) => o.side === 'away' && ok(o));
        if (mh && ma) tick('sbr', gid, nm, 'm', [mh.odds, ma.odds]);
        const to = (e.total || []).find((o) => o.side === 'over' && ok(o)), tu = (e.total || []).find((o) => o.side === 'under' && ok(o));
        if (to && tu && Number.isFinite(to.value) && to.value === tu.value) tick('sbr', gid, nm, 't', [to.value, to.odds, tu.odds]);
      }
    }
    if (anLogged++ < 8) console.log(`action network ${lg} ${day}: ${n} pre-game games`);
    await sleep(800);
  }
}
async function pinJson(u) { try { const r = await fetch(u, { headers: PIN_HDR }); return r.ok ? await r.json() : null; } catch (e) { return null; } }
const pinLeagues = {};
async function pin(sport) {
  const L = PIN_LEAGUE[sport], lgName = SPORTS[sport];
  if (!pinLeagues[L[0]]) { const j = await pinJson(`${PIN}/sports/${L[0]}/leagues?all=false`); if (!j) { console.log('pinnacle league list failed (outage?)'); return; } pinLeagues[L[0]] = j; }
  const lg = pinLeagues[L[0]].find((x) => x.name === L[1]); if (!lg) return;
  const [mus, mks] = await Promise.all([pinJson(`${PIN}/leagues/${lg.id}/matchups`), pinJson(`${PIN}/leagues/${lg.id}/markets/straight`)]);
  if (!mus || !mks) return;
  const ok = new Set(), now = Date.now();
  for (const m of mus) {
    if (m.type !== 'matchup' || m.parentId || m.isLive || new Date(m.startTime).getTime() <= now) continue;
    const h = (m.participants || []).find((x) => x.alignment === 'home'), a = (m.participants || []).find((x) => x.alignment === 'away');
    if (!h || !a || /\(.*(games|sets|corners)\)/i.test(h.name + a.name)) continue;
    ok.add(m.id); meta('pin', String(m.id), lgName, h.name, a.name, m.startTime);
  }
  for (const k of mks) {
    if (!ok.has(k.matchupId) || k.period !== 0 || k.isAlternate || k.status !== 'open') continue;
    const pr = Object.fromEntries((k.prices || []).map((x) => [x.designation, x]));
    const lim = (k.limits || []).find((x) => x.type === 'maxRiskStake')?.amount, g = String(k.matchupId);
    if (k.type === 'moneyline' && pr.home && pr.away && !pr.draw) tick('pin', g, 'pinnacle', 'm', [pr.home.price, pr.away.price], lim);
    if (k.type === 'spread' && pr.home && pr.away && Number.isFinite(pr.home.points)) tick('pin', g, 'pinnacle', 's', [pr.home.points, pr.home.price, pr.away.price], lim);
    if (k.type === 'total' && pr.over && pr.under && Number.isFinite(pr.over.points)) tick('pin', g, 'pinnacle', 't', [pr.over.points, pr.over.price, pr.under.price], lim);
  }
  // Dec 21: Pinnacle PLAYER PROPS (NBA points, NFL receptions/yards...; they are 'special' matchups in the same two responses, so no extra
  // calls). Gives every prop bet a sharp closing price. Tick: {s:'pinp', g:<main matchup id>, b:<player>, k:<stat units>, v:[line,over,under], lim}
  const sp = new Map(); for (const m of mus) if (m.type === 'special' && /player/i.test(m.special?.category || '') && m.parentId && new Date(m.startTime).getTime() > now) sp.set(m.id, m);
  let np = 0;
  for (const k of mks) {
    const m = sp.get(k.matchupId); if (!m || k.type !== 'total' || k.isAlternate || (k.status && k.status !== 'open')) continue;
    const nm = Object.fromEntries((m.participants || []).map((x) => [x.id, String(x.name).toLowerCase()])), o = {}; for (const x of k.prices || []) o[nm[x.participantId]] = x;
    if (!o.over || !o.under || !Number.isFinite(o.over.points) || o.over.points !== o.under.points) continue;
    const g = String(m.parentId), h = (m.parent?.participants || []).find((x) => x.alignment === 'home'), a = (m.parent?.participants || []).find((x) => x.alignment === 'away');
    if (!ok.has(m.parentId) && h && a) meta('pin', g, lgName, h.name, a.name, m.startTime);
    tick('pinp', g, String(m.special.description || '').replace(/ Total .*$/, '').trim(), m.units || '?', [o.over.points, o.over.price, o.under.price], (k.limits || []).find((x) => x.type === 'maxRiskStake')?.amount); np++;
  }
  if (np && pass % 10 === 0) console.log(`pinnacle ${lgName} player props: ${np}`);
}
// Dec 15: ESPN injury report timeline (free). Each status change gets OUR timestamp, so later we can measure how many minutes after
// an injury/status change Pinnacle and each US book move (news-timing thread). Tick: {s:'inj', g:team, b:player, k:league, v:[status, date, comment]}
const INJ = { NBA: 'basketball/nba', NHL: 'hockey/nhl', NFL: 'football/nfl' };
async function injuries() {
  for (const [lg, path] of Object.entries(INJ)) {
    try {
      const r = await fetch(`https://site.api.espn.com/apis/site/v2/sports/${path}/injuries`, { headers: { 'user-agent': UA['user-agent'] } });
      if (!r.ok) { console.log('injuries', lg, 'HTTP', r.status); continue; }
      const j = await r.json(); let n = 0;
      for (const team of j.injuries || []) for (const x of team.injuries || []) {
        const who = x.athlete?.displayName; if (!who) continue; n++;
        tick('inj', team.displayName || team.id || '?', who, lg, [x.status || x.type?.description || '?', x.date || null, String(x.shortComment || '').slice(0, 160)]);
      }
      if (pass === 0) console.log('injuries', lg, n, 'players listed');
    } catch (e) { console.log('injuries', lg, e.message); }
  }
}
const end = Date.now() + MINUTES * 60e3;
let pass = 0;
while (Date.now() < end) {
  const t0 = Date.now();
  try { await an('womens-college'); } catch (e) { console.log('an women', e.message); }
  for (const sp of Object.keys(SPORTS)) {
    try { await pin(sp); } catch (e) { console.log('pin', sp, e.message); }   // Pinnacle first: it is the reference we time the books against
    try { await sbr(sp); } catch (e) { console.log('sbr', sp, e.message); }
    try { await an(sp); } catch (e) { console.log('an', sp, e.message); }
  }
  if (pass % 3 === 0) await injuries();
  pass++; console.log(`pass ${pass} done in ${Math.round((Date.now() - t0) / 1000)} s, ticks so far ${nTicks}`);
  const wait = PASS_SEC * 1000 - (Date.now() - t0);
  if (Date.now() + wait >= end) break;
  if (wait > 0) await sleep(wait);
}
out.end();
try { fs.writeFileSync(INJ_STATE, JSON.stringify(Object.fromEntries([...last].filter(([k]) => k.startsWith('inj|'))))); } catch (e) { /* ignore */ }
console.log(`chunk done: ${pass} passes, ${nTicks} ticks -> ${OUT}`);
