// On-demand prices for boost picks (Dec 31 2026, user request). Prints only. ARGS: "sport_key~TeamWord|TeamWord~markets;..."  Never bets. Stops at PROP_FLOOR. Logs are locked.
import { balance, PROP_FLOOR } from './credits.mjs';
const KEY = process.env.ODDS_API_KEY, BOOKS = 'draftkings,fanduel,fanatics,betmgm,williamhill_us,betrivers,espnbet,hardrockbet,pinnacle,bovada';
let left = await balance(); console.log('credits', left, 'floor', PROP_FLOOR);
for (const part of (process.env.ARGS || '').split(';').filter(Boolean)) {
  const [sk, pick, mk] = part.trim().split('~'), W = pick.split('|'), cost = mk.split(',').length;
  const ev = await (await fetch(`https://api.the-odds-api.com/v4/sports/${sk}/events?apiKey=${KEY}`)).json(); if (!Array.isArray(ev)) { console.log('EVENTS', JSON.stringify(ev).slice(0, 200)); continue; }
  for (const g of ev.filter((g) => W.some((w) => w === '*' || (g.home_team + g.away_team).includes(w)) && Date.parse(g.commence_time) > Date.now() && Date.parse(g.commence_time) < Date.now() + 34 * 3600e3)) {
    if (left != null && left - cost < PROP_FLOOR) { console.log('at the floor, stopped', left); break; }
    const r = await fetch(`https://api.the-odds-api.com/v4/sports/${sk}/events/${g.id}/odds?apiKey=${KEY}&bookmakers=${BOOKS}&markets=${mk}&oddsFormat=american&includeLinks=true`); left = Number(r.headers.get('x-requests-remaining')) || left;
    const j = await r.json(); console.log(`EVGAME|${sk}|${g.away_team}@${g.home_team}|${g.commence_time}|cost ${r.headers.get('x-requests-last')}|left ${left}${r.ok ? '' : ' ERR ' + JSON.stringify(j).slice(0, 200)}`);
    for (const B of j.bookmakers || []) for (const m of B.markets || []) for (const o of m.outcomes || []) console.log('LEG ' + JSON.stringify([`${g.away_team}@${g.home_team}`, m.key, o.description || '', o.name, o.point ?? null, B.key, o.price, /draftkings|fanduel|fanatics/.test(B.key) ? (o.link || m.link || B.link || null) : null, m.last_update || '']));
  }
}
// Pinnacle's free feed with every alternate: ARGS2-style list after "PIN " is not needed, all games in the window are printed
const PIN = 'https://guest.api.arcadia.pinnacle.com/0.1', H = { 'user-agent': 'Mozilla/5.0', accept: 'application/json', origin: 'https://www.pinnacle.com', referer: 'https://www.pinnacle.com/' };
const LG = { icehockey_nhl: 1456, basketball_nba: 487, americanfootball_nfl: 889, americanfootball_ncaaf: 880 };
for (const sk of new Set((process.env.ARGS || '').split(';').map((x) => x.trim().split('~')[0]).filter((x) => LG[x]))) {
  try {
    const [M, S] = await Promise.all(['matchups', 'markets/straight'].map(async (p) => (await fetch(`${PIN}/leagues/${LG[sk]}/${p}`, { headers: H })).json()));
    const by = {}; for (const m of M) if (m.type === 'matchup' && !m.parent && !m.isLive && Date.parse(m.startTime) < Date.now() + 34 * 3600e3) by[m.id] = m.participants.map((p) => p.name).join(' v ');
    for (const s of S) if (by[s.matchupId]) console.log('PIN ' + JSON.stringify([by[s.matchupId], s.key, s.prices.map((p) => [p.designation, p.points ?? null, p.price])]));
  } catch (e) { console.log('PIN failed', sk, e.message); }
}
console.log('END credits', left);
