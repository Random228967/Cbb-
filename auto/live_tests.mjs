// Live tests approved Dec 13, 2026 (free data only, never bets, never alerts):
//   nfl_wind  : Under at DraftKings when the Open-Meteo FORECAST at an outdoor kickoff is 10+ mph wind or 25+ mph gusts.
//               Backtest (actual wind, 2018-26): unders 58.8%, n=422.
//   nfl_teaser: Wong teaser underdog legs: closing-ish DraftKings spread +1.5 to +2.5, teased 6 points to +7.5/+8.5. Backtest (2018-26):
//               legs won 73-84% every season (avg 77.8%, n=510); break-even is 73.85% per leg at -120. Logged as legs, graded at the teased line.
//   nhl_goalie: confirmed starter (ESPN probables) has made < 35% of his team's starts (NHL API, 10+ team games) and the other
//               team's starter 50%+: back the other team's moneyline at DraftKings. Backtest: +8.6% ROI, n=1,297 (with caveats).
// MODE=scan logs new picks into live_tests_ledger.json; MODE=grade grades finished games from ESPN and records the DraftKings close.
import fs from 'node:fs';
import { BET_FLOOR } from './credits.mjs';
import { pushSend } from './push_lib.mjs';   // Dec 21 fix: alerts go through the app like every other alert (ntfy was turned off Dec 20)
const MODE = process.env.MODE || 'scan', FILE = 'live_tests_ledger.json';
const UA = { 'user-agent': 'Mozilla/5.0 (Deep Edge research)', accept: 'application/json' };
const PIN = 'https://guest.api.arcadia.pinnacle.com/0.1', PH = { ...UA, origin: 'https://www.pinnacle.com', referer: 'https://www.pinnacle.com/' };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function J(u, h = UA) { for (let i = 0; i < 3; i++) { try { const r = await fetch(u, { headers: h }); if (r.status === 404) return null; if (r.ok) return await r.json(); } catch (e) {} await sleep(1200 * (i + 1)); } return null; }
const imp = (o) => (o < 0 ? -o / (-o + 100) : 100 / (o + 100)), dec = (o) => (o > 0 ? 1 + o / 100 : 1 + 100 / -o);
const am = (x) => { if (x == null) return null; const s = String(x).trim().replace('+', '').toUpperCase(); if (s === 'EVEN' || s === 'EV') return 100; const v = Number(s); return Number.isFinite(v) ? v : null; };
const ymd = (d) => d.toISOString().slice(0, 10).replace(/-/g, '');
const led = fs.existsSync(FILE) ? JSON.parse(fs.readFileSync(FILE, 'utf8')) : { schema: 'live_tests_v1', note: 'Free live tests (Dec 13, 2026). nfl_wind real bets (1/2u) from Dec 13; others never bet. nfl_wind: forecast wind unders; nhl_goalie: fade teams starting a backup goalie.', picks: [] };
const have = new Set(led.picks.map((p) => p.pick_id));
// Dec 18 fix: strip accents first (NHL API 'Dostál' vs 'Dostal' made a starter look like a backup)
const norm = (s) => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z ]/g, ' ').replace(/\s+/g, ' ').trim();

// Phone alert for a real wind bet (same discreet style and app card as the scanner's alerts). You place it, or not.
const NOTIFY = (() => { try { return JSON.parse(fs.readFileSync('auto/notify.json', 'utf8')) || {}; } catch (e) { return {}; } })();
const NTFY = process.env.NTFY_TOPIC || NOTIFY.ntfy_topic || '';
async function windAlert(p) {
  const etMin = (() => { const d = new Date(new Date().toLocaleString('en-US', { timeZone: 'America/New_York' })); return d.getHours() * 60 + d.getMinutes(); })();
  // Dec 18 fix: returns null when sent, else the reason it was not (the caller marks the pick a real bet only when sent)
  if (!NTFY) return 'no ntfy topic'; if (NOTIFY.alerts === 'paused') return 'alerts paused'; if (etMin < 418 || etMin >= 1425) return 'outside alert hours';   // alerts 6:58 AM - 11:45 PM ET only
  const amS = (o) => (o > 0 ? '+' : '') + o, LG = p.sport || 'NFL', url = LG === 'NHL' ? 'https://sportsbook.draftkings.com/leagues/hockey/nhl' : 'https://sportsbook.draftkings.com/leagues/football/nfl';
  const appPick = { s: p.selection, g: p.game, l: LG, t: p.commence_time, p: p.price, b: 'draftkings', su: 0.5, u: url, k: p.pick_id, a: [], f: LG === 'NHL' ? (p.pin_fair ?? 0.55) : (p.pin_under_fair ?? 0.6), e: Number((100 * ((LG === 'NHL' ? (p.pin_fair ?? 0.55) : (p.pin_under_fair ?? 0.6)) * dec(p.price) - 1)).toFixed(1)) };
  const appUrl = (NOTIFY.app_url || 'https://random228967.github.io/Cbb-/') + '#nupick=' + Buffer.from(JSON.stringify(appPick)).toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  const time = new Date(p.commence_time).toLocaleString('en-US', { timeZone: 'America/New_York', hour: 'numeric', minute: '2-digit' });
  const discreet = NOTIFY.style !== 'detailed';
  const body = discreet ? `Got a ½ bet for ${time} (sent ${new Date().toLocaleTimeString('en-US', { timeZone: 'America/New_York', hour: 'numeric', minute: '2-digit' })}). Tap to see it.`
    : LG === 'NHL' ? `${p.game} (NHL), ${time} ET\nDraftKings ${p.selection} ${amS(p.price)}\nBacked-up goalie: ${p.backup_goalie}. Facing: ${p.other_goalie}.\nStake: 0.5u. Nothing is bet unless you place it.`
    : `${p.game} (NFL), ${time} ET\nDraftKings ${p.selection} ${amS(p.price)}\nForecast wind ${p.wind} mph (gusts ${p.gust}) at kickoff. Wind unders: 60% over 483 games.\nStake: 0.5u. Nothing is bet unless you place it.`;
  const headers = discreet ? { Title: NOTIFY.title || 'Message', Priority: 'high', Click: appUrl } : { Title: `Bet? ${p.selection} ${amS(p.price)} @ DraftKings`, Priority: 'high', Click: appUrl };
  const pr = await pushSend({ title: NOTIFY.title || 'Message', body, url: appUrl }); let ok = /sent [1-9]/.test(pr);
  if (NOTIFY.ntfy !== 'off') try { ok = (await fetch(`https://ntfy.sh/${NTFY}`, { method: 'POST', body, headers })).ok || ok; } catch (e) { console.log('ntfy failed', e.message); }
  if (!ok) { console.log('::error::ALERT NOT DELIVERED:', p.game, p.selection, pr); return pr; }
  p.alerted_at = new Date().toISOString(); console.log('alert sent:', p.game, p.selection); return null;
}

// Dec 25 fix (user: Make bet buttons blank): price and bet-slip link at each of his three books for a real bet, saved as p.books3 for the app's buttons.
// 2 Odds API credits per bet. Never below the credit floor (credits.mjs), never when odds_api is off. A failure never stops the bet or its alert.
async function addBooks(p) {
  const K = process.env.ODDS_API_KEY; if (!K || NOTIFY.odds_api === 'off' || p.books3) return;
  try {
    const goalie = p.test === 'nhl_goalie', H = `https://api.the-odds-api.com/v4/sports/${goalie ? 'icehockey_nhl' : 'americanfootball_nfl'}/events`, T = () => ({ signal: AbortSignal.timeout(12000) });
    const r0 = await fetch(`${H}?apiKey=${K}`, T()), evs = await r0.json(); if (!(Number(r0.headers.get('x-requests-remaining')) > BET_FLOOR + 10) || !Array.isArray(evs)) { console.log('book links skipped: credits or feed'); return; }
    const [aw, hm] = p.game.split(' @ ').map(norm), last = (x) => norm(x).split(' ').pop();
    const e = evs.find((x) => last(x.home_team) === hm.split(' ').pop() && last(x.away_team) === aw.split(' ').pop() && Math.abs(new Date(x.commence_time) - new Date(p.commence_time)) < 6 * 3600e3); if (!e) { console.log('book links: game not found', p.game); return; }
    const r = await fetch(`${H}/${e.id}/odds?apiKey=${K}&bookmakers=draftkings,fanduel,fanatics&markets=${goalie ? 'h2h' : 'totals,alternate_totals'}&oddsFormat=american&includeLinks=true`, T()), j = await r.json(), out = {};
    for (const b of j.bookmakers || []) {
      const os = (b.markets || []).flatMap((m) => (m.outcomes || []).map((o) => ({ price: o.price, line: o.point ?? null, link: o.link || m.link || null, main: !/^alternate/.test(m.key), name: o.name })))
        .filter((o) => (goalie ? last(o.name) === last(p.selection.replace(/ ML$/, '')) : o.name === 'Under'));
      const x = os.find((o) => goalie || Number(o.line) === Number(p.line)) || os.find((o) => o.main); if (x) out[b.key] = { price: x.price, line: x.line, link: x.link };
    }
    if (Object.keys(out).length) { p.books3 = out; p.books3_at = new Date().toISOString(); } console.log('book links:', p.game, Object.entries(out).map(([k, v]) => `${k} ${v.line ?? ''} ${v.price} ${v.link ? 'link' : 'no link'}`).join(' | '), 'left', r.headers.get('x-requests-remaining'));
  } catch (e) { console.log('book links failed', e.message); }
}

// DraftKings line from ESPN's odds feed: current (pre-game) or close (graded)
async function dkOdds(sp, lg, id) {
  const o = await J(`https://sports.core.api.espn.com/v2/sports/${sp}/leagues/${lg}/events/${id}/competitions/${id}/odds?limit=50`);
  const items = o?.items || [];
  // Dec 24 fix: ESPN now also writes the book as 'Draft Kings'; the real DraftKings price was treated as another book and the Dec 24 wind bet got no alert
  const isDK = (i) => /^draft\s*kings$/i.test(i.provider?.name || ''); const it = items.find(isDK) || items.find((i) => i.provider?.name === 'ESPN BET') || items[0];
  if (!it) return null;
  const pick = (side, k) => { const t = it[side] || {}; return am(t[k]?.moneyLine?.american ?? (k === 'current' ? t.moneyLine : null)); };
  const tot = (k) => { const t = it[k] || {}; return { total: am(t.total?.american ?? t.total?.alternateDisplayValue), over: am(t.over?.american), under: am(t.under?.american) }; };
  return { provider: isDK(it) ? 'DraftKings' : it.provider?.name, under_real: am(it.current?.under?.american) ?? am(it.underOdds), ml_home: pick('homeTeamOdds', 'current'), ml_away: pick('awayTeamOdds', 'current'), cur: tot('current'), close: tot('close'),
    spread_home: it.spread != null ? Number(it.spread) : null,
    ml_home_close: pick('homeTeamOdds', 'close'), ml_away_close: pick('awayTeamOdds', 'close'), total_now: it.overUnder != null ? Number(it.overUnder) : null, under_odds: am(it.underOdds) };
}
async function pinGames(sportId, name) {
  const lgs = await J(`${PIN}/sports/${sportId}/leagues?all=false`, PH); const lg = (lgs || []).find((x) => x.name === name); if (!lg) return [];
  const [mus, mks] = await Promise.all([J(`${PIN}/leagues/${lg.id}/matchups`, PH), J(`${PIN}/leagues/${lg.id}/markets/straight`, PH)]);
  const out = [];
  for (const m of mus || []) {
    if (m.type !== 'matchup' || m.parentId || m.isLive) continue;
    const h = m.participants?.find((p) => p.alignment === 'home'), a = m.participants?.find((p) => p.alignment === 'away'); if (!h || !a) continue;
    const g = { home: h.name, away: a.name, start: m.startTime };
    for (const k of mks || []) {
      if (k.matchupId !== m.id || k.period !== 0 || k.isAlternate) continue;
      const pr = Object.fromEntries((k.prices || []).map((x) => [x.designation, x]));
      if (k.type === 'moneyline' && pr.home && pr.away) g.m = [pr.home.price, pr.away.price];
      if (k.type === 'total' && pr.over && pr.under) g.t = [pr.over.points, pr.over.price, pr.under.price];
    }
    out.push(g);
  }
  return out;
}
const pinFor = (pgs, home, away, t) => pgs.find((g) => Math.abs(new Date(g.start) - new Date(t)) < 6 * 3600e3 && norm(home).includes(norm(g.home).split(' ').pop()) && norm(away).includes(norm(g.away).split(' ').pop()));

async function scanWind() {
  const now = Date.now();
  const sb = await J('https://site.api.espn.com/apis/site/v2/sports/football/nfl/scoreboard');   // current week (date ranges return 400)
  const pins = await pinGames(15, 'NFL'); const geo = new Map(); let n = 0, checked = 0;
  for (const ev of sb?.events || []) {
    const c = ev.competitions?.[0] || {}, t = new Date(ev.date).getTime(), id = `nfl_wind_${ev.id}`;
    if (ev.status?.type?.state !== 'pre' || t < now + 10 * 60e3 || t > now + 8 * 3600e3 || have.has(id)) continue;
    if (c.venue?.indoor !== false || !c.venue?.address?.city) continue;
    if (/sofi/i.test(c.venue.fullName || '')) { console.log(`  skipped ${ev.name}: SoFi Stadium has a fixed roof`); continue; }   // Dec 27 (user yes): ESPN lists SoFi as outdoor
    checked++;
    const city = c.venue.address.city, state = c.venue.address.state || '';
    if (!geo.has(city)) { const g = await J(`https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(city)}&count=10&country_code=US`); geo.set(city, (g?.results || []).find((r) => !state || (r.admin1 || '').toLowerCase().startsWith(state.toLowerCase().slice(0, 4))) || (g?.results || [])[0] || null); }
    const loc = geo.get(city); if (!loc) continue;
    const f = await J(`https://api.open-meteo.com/v1/forecast?latitude=${loc.latitude}&longitude=${loc.longitude}&hourly=wind_speed_10m,wind_gusts_10m,temperature_2m&wind_speed_unit=mph&temperature_unit=fahrenheit&timezone=UTC&forecast_days=4`);
    const h = f?.hourly; if (!h?.time) continue;
    const k0 = h.time.findIndex((x) => x.slice(0, 13) === ev.date.slice(0, 13)); if (k0 < 0) continue;
    const avg = (a) => { const v = [0, 1, 2].map((i) => a[k0 + i]).filter((x) => x != null); return v.length ? v.reduce((s, x) => s + x, 0) / v.length : null; };
    const wind = avg(h.wind_speed_10m), gust = avg(h.wind_gusts_10m), temp = avg(h.temperature_2m);
    const team = (s) => (c.competitors || []).find((x) => x.homeAway === s)?.team?.displayName;
    console.log(`  ${team('away')} @ ${team('home')} (${city}): forecast wind ${wind?.toFixed(1)} mph, gusts ${gust?.toFixed(1)}`);
    // Dec 20 (research data, logging only): every checked outdoor game gets a forecast row (+ DK total now); grade() adds the observed
    // wind (Open-Meteo past hours), the final total and the DK close -> forecast-vs-actual + total-move dataset. Never bets or alerts.
    try {
      const ob = ((led.wind_obs ||= {})[ev.id] ||= { game: `${team('away')} @ ${team('home')}`, commence_time: ev.date, venue: c.venue.fullName, lat: loc.latitude, lon: loc.longitude, fc: [] });
      const dk0 = (wind >= 10 || gust >= 25) ? null : await dkOdds('football', 'nfl', ev.id);
      ob.fc.push({ at: new Date().toISOString(), wind: wind == null ? null : Number(wind.toFixed(1)), gust: gust == null ? null : Number(gust.toFixed(1)), temp: temp == null ? null : Math.round(temp), dk_total: dk0?.cur?.total ?? dk0?.total_now ?? null });
    } catch (e) { console.log('wind_obs:', e.message); }
    if (!(wind >= 10 || gust >= 25)) continue;
    const dk = await dkOdds('football', 'nfl', ev.id); const line = dk?.cur?.total ?? dk?.total_now; if (line == null) continue;
    const P = pinFor(pins, team('home'), team('away'), ev.date);
    const pinUnder0 = P?.t ? imp(P.t[2]) / (imp(P.t[1]) + imp(P.t[2])) : null;
    // Dec 22 fix: the fair Under chance was Pinnacle's at ITS total, shown in the app as the fair chance of DK's line (Dec 21 KC: DK 36.5 vs Pinnacle 37 = +0.5% shown, ~-7% real).
    // Move it to DK's line at ~3.5% per point (NFL totals; information only, the wind rule itself does not use it).
    const pinUnder = pinUnder0 == null ? null : Math.min(0.95, Math.max(0.05, pinUnder0 + 0.035 * (Number(line) - Number(P.t[0]))));
    led.picks.push({ pick_id: id, test: 'nfl_wind', sport: 'NFL', event_id: ev.id, game: `${team('away')} @ ${team('home')}`, commence_time: ev.date, selection: `Under ${line}`, side: 'under', line,
      price: dk?.cur?.under ?? dk?.under_odds ?? -110, book: 'DraftKings', pin_total: P?.t?.[0] ?? null, pin_under_fair_at_pin_line: pinUnder0 == null ? null : Number(pinUnder0.toFixed(4)), pin_under_fair: pinUnder == null ? null : Number(pinUnder.toFixed(4)),
      wind: Number(wind.toFixed(1)), gust: gust == null ? null : Number(gust.toFixed(1)), temp: temp == null ? null : Math.round(temp), venue: c.venue.fullName, logged_at: new Date().toISOString(), status: 'OPEN', pnl: 0 });
    have.add(id); n++;
    // Dec 13: approved as a REAL bet at 1/2 unit, but only on the rule the backtest proved (sustained wind 10+ mph; gust-only stays a test)
    const pk = led.picks[led.picks.length - 1];
    // Dec 18 fix: only a real DraftKings under price can become a bet (was: a missing price defaulted to -110, other providers labelled DraftKings)
    const realDk = dk?.provider === 'DraftKings' && dk.under_real != null;
    if (!realDk) pk.price_note = `no real DraftKings under price (provider ${dk?.provider || 'none'}); test only`;
    if (wind >= 10 && realDk && pk.price >= -125) { pk.stake_u = 0.5; const why = await windAlert(pk); if (why == null) pk.bet = true; else { delete pk.stake_u; pk.bet_suppressed = why; } }
  }
  console.log(`nfl_wind: ${checked} outdoor games checked, ${n} logged`);
}

const NHL_ABBR = { NJ: 'NJD', TB: 'TBL', LA: 'LAK', SJ: 'SJS', UTAH: 'UTA' };
async function scanTeasers() {
  const now = Date.now(), sb = await J('https://site.api.espn.com/apis/site/v2/sports/football/nfl/scoreboard'); let n = 0;
  for (const ev of sb?.events || []) {
    const c = ev.competitions?.[0] || {}, t = new Date(ev.date).getTime(), id = `nfl_teaser_${ev.id}`;
    if (ev.status?.type?.state !== 'pre' || t < now + 10 * 60e3 || t > now + 8 * 3600e3 || have.has(id)) continue;
    const dk = await dkOdds('football', 'nfl', ev.id); const hs = dk?.spread_home; if (hs == null) continue;
    const dogSide = hs > 0 ? 'home' : 'away', L = Math.abs(hs); if (!(L >= 1.5 && L <= 2.5)) continue;
    const team = (s) => (c.competitors || []).find((x) => x.homeAway === s)?.team?.displayName;
    led.picks.push({ pick_id: id, test: 'nfl_teaser', sport: 'NFL', event_id: ev.id, game: `${team('away')} @ ${team('home')}`, commence_time: ev.date, side: dogSide,
      selection: `${team(dogSide)} +${L + 6} (teaser leg from +${L})`, line: L, teased: L + 6, price: null, book: 'DraftKings', logged_at: new Date().toISOString(), status: 'OPEN', pnl: 0 });
    have.add(id); n++;
  }
  console.log(`nfl_teaser: ${n} underdog legs logged`);
}
async function scanGoalies() {
  const now = Date.now(), sb = { events: [] };
  for (const off of [-5 * 3600e3, 19 * 3600e3]) { const j = await J(`https://site.api.espn.com/apis/site/v2/sports/hockey/nhl/scoreboard?dates=${ymd(new Date(now + off))}`); for (const e of j?.events || []) if (!sb.events.some((x) => x.id === e.id)) sb.events.push(e); }
  const pins = await pinGames(19, 'NHL'), stats = new Map(); let n = 0, confirmed = 0, games = 0;
  // Dec 14: ESPN rarely marks both starters confirmed, so the test logged nothing. Second free source: DailyFaceoff's public starting-goalies
  // page (its "Confirmed" news status). A side counts as confirmed if EITHER source confirms it; the source is recorded on the pick.
  const dfo = [];
  for (const off of [0, 24 * 3600e3]) {
    try {
      const d = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York' }).format(new Date(now + off));
      const r = await fetch(`https://www.dailyfaceoff.com/starting-goalies/${d}`, { headers: { 'user-agent': UA['user-agent'], accept: 'text/html' }, signal: AbortSignal.timeout(20000) });
      const m = r.ok ? (await r.text()).match(/<script id="__NEXT_DATA__"[^>]*>([\s\S]*?)<\/script>/) : null;
      if (m) for (const g of JSON.parse(m[1])?.props?.pageProps?.data || []) dfo.push(g);
    } catch (e) { console.log('dailyfaceoff unavailable:', e.message); }
  }
  const dfoSide = (s, teamName) => { for (const g of dfo) { if (norm(g[`${s}TeamName`]) === norm(teamName)) return { goalie: g[`${s}GoalieName`] || null, status: g[`${s}NewsStrengthName`] || null }; } return null; };
  const share = async (abbr, name) => {
    const a = NHL_ABBR[abbr] || abbr;
    if (!stats.has(a)) stats.set(a, await J(`https://api-web.nhle.com/v1/club-stats/${a}/now`));
    const gl = stats.get(a)?.goalies || []; const tot = gl.reduce((s, g) => s + (g.gamesStarted || 0), 0);
    const last = norm(name).split(' ').pop(), first = norm(name)[0];
    const g = gl.find((x) => norm(x.lastName?.default) === last && norm(x.firstName?.default)[0] === first) || gl.find((x) => norm(x.lastName?.default) === last);
    return { gs: g ? g.gamesStarted || 0 : 0, tot, share: tot >= 10 && g ? (g.gamesStarted || 0) / tot : null, found: !!g };   // Dec 18 fix: goalie not found -> unknown (skip), not a 0% backup
  };
  for (const ev of sb?.events || []) {
    const c = ev.competitions?.[0] || {}, t = new Date(ev.date).getTime(), id = `nhl_goalie_${ev.id}`;
    if (ev.status?.type?.state !== 'pre' || t < now + 5 * 60e3 || t > now + 10 * 3600e3 || have.has(id)) continue;
    games++;
    const side = {};
    for (const s of ['home', 'away']) {
      const x = (c.competitors || []).find((y) => y.homeAway === s) || {}, pb = (x.probables || []).find((p) => /goalie/i.test(p.name || ''));
      side[s] = { abbr: x.team?.abbreviation, name: x.team?.displayName, goalie: pb?.athlete?.displayName || null, confirmed: pb?.status?.type === 'confirmed', src: 'espn' };
      const df = dfoSide(s, x.team?.displayName);
      if (!side[s].confirmed && df && /confirmed/i.test(df.status || '') && df.goalie) Object.assign(side[s], { goalie: df.goalie, confirmed: true, src: 'dailyfaceoff' });
    }
    if (!side.home.confirmed || !side.away.confirmed) continue;
    confirmed++;
    for (const s of ['home', 'away']) Object.assign(side[s], await share(side[s].abbr, side[s].goalie));
    const backup = ['home', 'away'].find((s) => side[s].share != null && side[s].share < 0.35);
    const other = backup === 'home' ? 'away' : 'home';
    console.log(`  ${side.away.abbr} ${side.away.goalie} (${side.away.share == null ? '?' : Math.round(100 * side.away.share) + '%'}) @ ${side.home.abbr} ${side.home.goalie} (${side.home.share == null ? '?' : Math.round(100 * side.home.share) + '%'})`);
    if (!backup || !(side[other].share >= 0.5)) continue;
    const dk = await dkOdds('hockey', 'nhl', ev.id); const price = dk?.provider === 'DraftKings' ? (other === 'home' ? dk.ml_home : dk.ml_away) : null; if (price == null) continue;   // Dec 21 fix: ESPN sometimes falls back to another book; that price was labelled DraftKings
    const P = pinFor(pins, side.home.name, side.away.name, ev.date);
    const pinP = P?.m ? (() => { const ph = imp(P.m[0]) / (imp(P.m[0]) + imp(P.m[1])); return other === 'home' ? ph : 1 - ph; })() : null;
    led.picks.push({ pick_id: id, test: 'nhl_goalie', sport: 'NHL', event_id: ev.id, game: `${side.away.name} @ ${side.home.name}`, commence_time: ev.date, selection: `${side[other].name} ML`, side: other,
      price, book: 'DraftKings', pin_fair: pinP == null ? null : Number(pinP.toFixed(4)), pin_ev: pinP == null ? null : Number((pinP * dec(price) - 1).toFixed(4)),
      starter_src: `${side.away.src}/${side.home.src}`, backup_goalie: `${side[backup].goalie} (${side[backup].gs} of ${side[backup].tot} starts)`, other_goalie: `${side[other].goalie} (${side[other].gs} of ${side[other].tot} starts)`,
      logged_at: new Date().toISOString(), status: 'OPEN', pnl: 0 });
    have.add(id); n++;
    // Dec 15: promoted to a REAL 1/2u bet at the user's request. Guard: DraftKings must not be more than 2% worse than Pinnacle's fair price
    // (the market already prices many backup starts; Dec 14's SJ -218 was -3.8% vs Pinnacle). Cheaper prices stay logged as tests only.
    const pk = led.picks[led.picks.length - 1];
    if (pk.pin_ev != null && pk.pin_ev >= -0.02 && price >= -250 && price <= 200) { pk.stake_u = 0.5; const why = await windAlert(pk); if (why == null) pk.bet = true; else { delete pk.stake_u; pk.bet_suppressed = why; } }   // Dec 18 fix: bet only once alerted
  }
  console.log(`nhl_goalie: ${games} upcoming games, ${confirmed} with both starters confirmed (ESPN or DailyFaceoff: ${dfo.length} DFO games read), ${n} logged`);
}

async function grade() {
  let g = 0;
  for (const p of led.picks.filter((x) => x.status === 'OPEN' && new Date(x.commence_time).getTime() < Date.now() - 3.5 * 3600e3)) {
    const [sp, lg] = p.sport === 'NFL' ? ['football', 'nfl'] : ['hockey', 'nhl'];
    const s = await J(`https://site.api.espn.com/apis/site/v2/sports/${sp}/${lg}/summary?event=${p.event_id}`);
    const comp = s?.header?.competitions?.[0]; if (!comp?.status?.type?.completed) { if (Date.now() - new Date(p.commence_time) > 3 * 86400e3) { p.status = 'VOID'; p.note = 'no final score'; } continue; }
    const sc = (side) => Number((comp.competitors || []).find((x) => x.homeAway === side)?.score);
    const H = sc('home'), A = sc('away'); p.score = `${A}-${H}`;
    const dk = await dkOdds(sp, lg, p.event_id);
    if (p.test === 'nfl_teaser') {
      const dm = p.side === 'home' ? H - A : A - H; p.status = dm + p.teased > 0 ? 'WIN' : dm + p.teased < 0 ? 'LOSS' : 'PUSH';
      p.pnl = 0; p.graded_at = new Date().toISOString(); g++; continue;   // legs: tracked as a win rate (needs 73.85%+ at -120)
    } else if (p.test === 'nfl_wind') {
      const tot = H + A; p.result_total = tot; p.status = tot < p.line ? 'WIN' : tot > p.line ? 'LOSS' : 'PUSH';
      if (dk?.close?.total != null) { p.close_total = dk.close.total; p.clv_pts = Number((p.line - dk.close.total).toFixed(1)); }
    } else {
      const won = p.side === 'home' ? H > A : A > H; p.status = won ? 'WIN' : 'LOSS';
      const ch = dk?.ml_home_close, ca = dk?.ml_away_close;
      if (ch != null && ca != null) { const ph = imp(ch) / (imp(ch) + imp(ca)), pc = p.side === 'home' ? ph : 1 - ph; p.close_price = p.side === 'home' ? ch : ca; p.clv_ev = Number((pc * dec(p.price) - 1).toFixed(4)); }
    }
    p.pnl = p.status === 'WIN' ? Number((dec(p.price) - 1).toFixed(4)) : p.status === 'LOSS' ? -1 : 0; p.graded_at = new Date().toISOString(); g++;
  }
  console.log(`graded ${g}`);
  // Dec 20: complete wind_obs rows (observed wind = Open-Meteo past-hours series at kickoff..+2h; final total; DK close). Logging only.
  let wo = 0;
  for (const [id, ob] of Object.entries(led.wind_obs || {})) {
    if (ob.obs || Date.now() - new Date(ob.commence_time) < 4 * 3600e3 || Date.now() - new Date(ob.commence_time) > 6 * 86400e3) continue;
    const f = await J(`https://api.open-meteo.com/v1/forecast?latitude=${ob.lat}&longitude=${ob.lon}&hourly=wind_speed_10m,wind_gusts_10m,temperature_2m&wind_speed_unit=mph&temperature_unit=fahrenheit&timezone=UTC&past_days=5&forecast_days=1`);
    const h = f?.hourly, k0 = h?.time ? h.time.findIndex((x) => x.slice(0, 13) === ob.commence_time.slice(0, 13)) : -1;
    const avg = (a) => { const v = [0, 1, 2].map((i) => a?.[k0 + i]).filter((x) => x != null); return v.length ? Number((v.reduce((s, x) => s + x, 0) / v.length).toFixed(1)) : null; };
    const s = await J(`https://site.api.espn.com/apis/site/v2/sports/football/nfl/summary?event=${id}`);
    const comp = s?.header?.competitions?.[0]; if (!comp?.status?.type?.completed || k0 < 0) continue;
    const tot = (comp.competitors || []).reduce((a, x) => a + Number(x.score || 0), 0);
    const dk = await dkOdds('football', 'nfl', id);
    ob.obs = { src: 'open-meteo past_days', wind: avg(h.wind_speed_10m), gust: avg(h.wind_gusts_10m), temp: avg(h.temperature_2m), at: new Date().toISOString() };
    ob.final_total = tot; ob.dk_close_total = dk?.close?.total ?? null; wo++;
  }
  console.log(`wind_obs completed ${wo}`);
}

// Dec 18: a qualifying bet whose alert could not go out (outside alert hours, ntfy error) is retried on later runs until 30 min before start.
async function retrySuppressed() {
  for (const p of led.picks) {
    if (!p.bet_suppressed || p.bet || p.bet_suppressed === 'alerts paused' || p.status !== 'OPEN') continue;
    if (new Date(p.commence_time).getTime() - Date.now() < 30 * 60e3) continue;
    // Dec 21 fix: a delayed alert goes out only if DraftKings still has the same bet at a price the rule allows
    const dk = p.test === 'nhl_goalie' ? await dkOdds('hockey', 'nhl', p.event_id) : await dkOdds('football', 'nfl', p.event_id);
    if (p.test === 'nfl_wind') { if (dk?.provider !== 'DraftKings' || Number(dk.cur?.total ?? dk.total_now) !== Number(p.line) || dk.under_real == null || !(dk.under_real >= -125)) { console.log('delayed alert held: line or price changed', p.game); continue; } p.price = dk.under_real; }
    else { const ml = dk?.provider === 'DraftKings' ? (p.side === 'home' ? dk.ml_home : dk.ml_away) : null; if (ml == null || dec(ml) < dec(p.price) - 0.05) { console.log('delayed alert held: price changed', p.game); continue; }
      // Dec 21 fix: use today's price (alert + grading) and re-check the -2% Pinnacle guard at it
      if (p.pin_fair == null || p.pin_fair * dec(ml) - 1 < -0.02) { console.log('delayed alert held: worse than Pinnacle allows', p.game); continue; }
      p.price = ml; p.pin_ev = Number((p.pin_fair * dec(ml) - 1).toFixed(4)); }
    const why = await windAlert(p);
    if (why == null) { p.bet = true; p.stake_u = 0.5; delete p.bet_suppressed; } else p.bet_suppressed = why;
  }
}
if (MODE === 'grade') await grade(); else { await retrySuppressed(); await scanWind(); await scanTeasers(); await scanGoalies(); for (const p of led.picks) if (p.bet && p.status === 'OPEN' && new Date(p.commence_time).getTime() > Date.now() + 5 * 60e3) await addBooks(p); }
led.updated_at = new Date().toISOString();
fs.writeFileSync(FILE, JSON.stringify(led, null, 1));
const rec = (t) => { const x = led.picks.filter((p) => p.test === t), w = x.filter((p) => p.status === 'WIN').length, l = x.filter((p) => p.status === 'LOSS').length; return `${t} ${w}-${l} (${x.reduce((s, p) => s + (p.pnl || 0), 0).toFixed(2)}u), ${x.filter((p) => p.status === 'OPEN').length} open`; };
console.log(rec('nfl_wind'), '|', rec('nfl_teaser'), '|', rec('nhl_goalie'));
