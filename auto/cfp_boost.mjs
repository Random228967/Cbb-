// CFP Round 1 DraftKings Profit Boost Pack (ID PW6EWX): token 1 = 50% boost, single/parlay, odds -200 or longer, max $50;
// token 2 = 30% boost, 3+ leg parlay, odds +300 or longer, max $50. Finds the best use of each, writes bonus_today.json, alerts by ntfy.
// Never places bets. DRY=1: print only (no file, no alert). ~40 Odds API credits per run.
import { PROP_FLOOR } from './credits.mjs';
import { ODDS_API_KEY, oddsOff } from './odds_switch.mjs';
import fs from 'node:fs';
const env = process.env, KEY = ODDS_API_KEY, DRY = env.DRY === '1';
if (oddsOff) { console.log('Odds API switched off (auto/notify.json odds_api)'); process.exit(0); }
const NOTIFY = JSON.parse(fs.readFileSync('auto/notify.json', 'utf8')), NTFY = env.NTFY_TOPIC || NOTIFY.ntfy_topic;
const CFPJ = JSON.parse(fs.readFileSync('auto/cfp.json', 'utf8')), CFP = CFPJ.teams;
const OTHERS = 'fanduel,betmgm,williamhill_us,betrivers,espnbet,hardrockbet,pinnacle,bovada';
const MK = 'h2h,spreads,totals,alternate_spreads,alternate_totals,player_pass_yds,player_rush_yds,player_reception_yds';
const dec = (a) => (a > 0 ? 1 + a / 100 : 1 + 100 / -a), imp = (a) => 1 / dec(a);
const am = (d) => (d >= 2 ? '+' + Math.round((d - 1) * 100) : String(-Math.round(100 / (d - 1))));
const med = (a) => { const s = [...a].sort((x, y) => x - y); const n = s.length; return n % 2 ? s[(n - 1) / 2] : (s[n / 2 - 1] + s[n / 2]) / 2; };
const etDay = (d = new Date()) => d.toLocaleDateString('en-CA', { timeZone: 'America/New_York' });
const etTime = (iso) => new Date(iso).toLocaleString('en-US', { timeZone: 'America/New_York', weekday: 'short', hour: 'numeric', minute: '2-digit' });
let left = '';
// Dec 18 fix: the workflow cron fires every Dec 18-19; only run while this promo is live (ET day <= promo_until)
if (!CFPJ.promo_until || etDay() > CFPJ.promo_until) { console.log('cfp boost: promo expired or not set (promo_until', CFPJ.promo_until, '); nothing to do'); process.exit(0); }
async function api(path) { const r = await fetch(`https://api.the-odds-api.com/v4/${path}${path.includes('?') ? '&' : '?'}apiKey=${KEY}`); left = r.headers.get('x-requests-remaining') || left; if (!r.ok) throw new Error(path.split('?')[0] + ' ' + r.status); return r.json(); }
const ev = await api('sports/americanfootball_ncaaf/events');
const now = Date.now();
const games = ev.filter((g) => CFP.includes(g.home_team) && CFP.includes(g.away_team) && new Date(g.commence_time) > now + 20 * 60000 && new Date(g.commence_time) < now + 80 * 3600000);
console.log('CFP games found:', games.map((g) => `${g.away_team} @ ${g.home_team} ${g.commence_time}`).join(' | ') || 'none');
if (+left && +left < PROP_FLOOR) { console.log('credits low, abort', left); process.exit(0); }
const cands = [];
for (const g of games) {
  const gname = `${g.away_team} @ ${g.home_team}`;
  const j = await api(`sports/americanfootball_ncaaf/events/${g.id}/odds?bookmakers=draftkings,${OTHERS}&markets=${MK}&oddsFormat=american&includeLinks=true`);
  // group: market -> key(name|desc|point) -> {book: price}
  const P = {};
  for (const B of j.bookmakers || []) for (const m of B.markets || []) for (const o of m.outcomes || []) {
    const k = `${m.key.replace('alternate_', '')}|${o.description || ''}|${o.name}|${o.point ?? ''}`;
    (P[k] ||= {})[B.key] = { price: o.price, link: o.link || m.link || null };
  }
  const opp = (k) => { const [mk, d, n, pt] = k.split('|'); if (mk === 'h2h') { const other = n === g.home_team ? g.away_team : g.home_team; return `${mk}|${d}|${other}|${pt}`; } if (mk === 'spreads') { const other = n === g.home_team ? g.away_team : g.home_team; return `${mk}|${d}|${other}|${-pt}`; } return `${mk}|${d}|${n === 'Over' ? 'Under' : 'Over'}|${pt}`; };
  for (const k of Object.keys(P)) {
    const dk = P[k].draftkings; if (!dk || dk.price < -1000) continue;
    const o = P[opp(k)]; if (!o) continue;
    const ps = [];
    for (const b of Object.keys(P[k])) if (b !== 'draftkings' && o[b]) ps.push(imp(P[k][b].price) / (imp(P[k][b].price) + imp(o[b].price)));
    const isProp = k.startsWith('player_');
    if (ps.length < (isProp ? 2 : 3)) continue;
    const p = med(ps) * (isProp ? 0.97 : 1); // props: small haircut, thinner markets
    const [mk, d, n, pt] = k.split('|');
    const text = mk === 'h2h' ? `${n} to win` : mk === 'spreads' ? `${n} ${pt > 0 ? '+' + pt : pt}` : mk === 'totals' ? `${n} ${pt} total points` : `${d} ${n} ${pt} ${mk.replace('player_', '').replace('_', ' ')}`;
    cands.push({ gid: g.id, game: gname, start: g.commence_time, mk, text, price: dk.price, dec: dec(dk.price), p, n: ps.length, edge: p * dec(dk.price) - 1, link: dk.link });
  }
}
console.log('candidates', cands.length, 'credits left', left);
const uniq = new Map(); for (const c of cands) { const k = c.gid + c.text; if (!uniq.has(k)) uniq.set(k, c); }
const pool = [...uniq.values()];
const M50 = (p, D) => p * (1 + 1.5 * (D - 1)) - 1, M30 = (p, D) => p * (1 + 1.3 * (D - 1)) - 1;
// ---- token 1: 50% boost, single or 2-leg across games, odds -200 or longer, win chance >= 50% ----
const t1 = [];
for (const c of pool) if (c.dec >= 1.5 && c.p >= 0.5 && c.edge >= -0.025) t1.push({ legs: [c], p: c.p, D: c.dec, un: c.edge });
const top = [...pool].filter((c) => c.p >= 0.55 && c.edge >= -0.025).sort((a, b) => b.edge - a.edge).slice(0, 30);
for (let i = 0; i < top.length; i++) for (let j = i + 1; j < top.length; j++) { const a = top[i], b = top[j]; if (a.gid === b.gid) continue; const p = a.p * b.p, D = a.dec * b.dec; if (p >= 0.5 && D >= 1.5) t1.push({ legs: [a, b], p, D, un: p * D - 1 }); }
for (const t of t1) t.ev = M50(t.p, t.D);
t1.sort((a, b) => b.ev - a.ev);
// ---- token 2: 3-4 leg parlay across different games, odds +300 or longer (cushion: >= +310) ----
const t2 = [];
const top2 = [...pool].filter((c) => c.p >= 0.45 && c.dec <= 3 && c.edge >= -0.03).sort((a, b) => b.edge - a.edge).slice(0, 36);
for (let n = 3; n <= 4; n++) (function rec(start, legs) {
  if (legs.length === n) { const p = legs.reduce((x, c) => x * c.p, 1), D = legs.reduce((x, c) => x * c.dec, 1); if (D >= 4.1) t2.push({ legs: [...legs], p, D, un: p * D - 1, ev: M30(p, D) }); return; }
  for (let i = start; i < top2.length; i++) { if (legs.some((l) => l.gid === top2[i].gid)) continue; legs.push(top2[i]); rec(i + 1, legs); legs.pop(); }
})(0, []);
t2.sort((a, b) => b.ev - a.ev);
const show = (t) => `EV ${(t.ev * 100).toFixed(1)}% win ${(t.p * 100).toFixed(0)}% odds ${am(t.D)} unboosted ${(t.un * 100).toFixed(1)}% :: ` + t.legs.map((l) => `${l.text} ${l.price} (${l.game}, ${l.n} books)`).join(' + ');
console.log('T1 top'); t1.slice(0, 5).forEach((t) => console.log('  ' + show(t)));
console.log('T2 top'); t2.slice(0, 5).forEach((t) => console.log('  ' + show(t)));
// strong enough? boosted EV, and the price itself must not be worse than the market
const best2 = t2.filter((t) => t.ev >= 0.12 && t.un >= -0.04);
const pick1 = t1.find((t) => t.ev >= 0.15 && t.un >= -0.02) || null;
const pick2 = best2.length ? best2.filter((t) => t.ev >= best2[0].ev - 0.04).sort((a, b) => b.p - a.p)[0] : null; // similar EV -> higher win rate
const mkLeg = (l) => ({ text: l.text + ' (' + l.game.replace(/ (Bulldogs|Utes|Fighting Irish|Demon Deacons|Longhorns|Volunteers|Hurricanes|Cougars|Hoosiers|Red Raiders|Hawkeyes|Broncos)/g, '') + ')', price: (l.price > 0 ? '+' : '') + l.price, link: l.link });
const tokens = [];
if (pick1) tokens.push({ id: 'PW6EWX-50', order: tokens.length + 1, title: 'CFP Round 1 50% Profit Boost', status: 'Opt in done? Pick the token on the slip', rule: 'Single, parlay, SGP or SGPx, total odds -200 or longer, max $50', type: pick1.legs.length === 1 ? 'Single' : '2-leg parlay', game: [...new Set(pick1.legs.map((l) => `${l.game} · ${etTime(l.start)} ET`))].join(' + '), legs: pick1.legs.map(mkLeg), stake: pick1.p >= 0.55 ? '$50 (max)' : '$25', est_odds: `${am(pick1.D)} before boost`, win: `About ${(pick1.p * 100).toFixed(0)}%`, best_for: 'Higher win rate', why: `Priced at or near the market's no-vig price (${(pick1.un * 100).toFixed(1)}% vs consensus of ${Math.min(...pick1.legs.map((l) => l.n))}+ books), so the 50% boost on the winnings does the work. Boosted EV about ${(pick1.ev * 100).toFixed(0)}%.`, steps: ['Add the leg(s) from the links', 'Select the 50% boost in the slip before you place it', 'Confirm total odds are -200 or longer and the price has not moved against you', 'Check for opt-outs and injuries before kickoff'] });
if (pick2) tokens.push({ id: 'PW6EWX-30', order: tokens.length + 1, title: 'CFP Round 1 30% Parlay Boost', status: 'Pick the token on the slip', rule: '3+ leg parlay, total odds +300 or longer, max $50', type: `${pick2.legs.length}-leg parlay`, game: [...new Set(pick2.legs.map((l) => etTime(l.start) + ' ET'))].join(' / '), legs: pick2.legs.map(mkLeg), stake: '$10 (max $50)', est_odds: `${am(pick2.D)} before boost`, win: `About ${(pick2.p * 100).toFixed(0)}%`, best_for: 'Best EV among 3+ leg parlays at +300 or longer', why: `Legs from different games priced near the market's no-vig price. Long shot by design, so keep the stake small. Boosted EV about ${(pick2.ev * 100).toFixed(0)}%.`, steps: ['Add all legs from the links', 'Select the 30% boost and confirm total odds show +300 or longer, else skip', 'Check for opt-outs and injuries before kickoff'] });
const until = games.length ? etDay(new Date(Math.max(...games.map((g) => +new Date(g.commence_time))))) : etDay();   // Dec 18 fix: no games -> no Invalid Date
const out = { day: etDay(), until, note: 'CFP Round 1 Profit Boost Pack picks. Prices are DraftKings lines from this morning, so check each price and the minimum odds on the slip before you place anything. You place every bet yourself.', footer: 'Win chances are estimates from the other books\' no-vig prices. Check opt-outs and injuries before kickoff.', tokens };
console.log(JSON.stringify(out).slice(0, 1500));
const lines = [];
if (pick1) lines.push(`50% boost: ${pick1.legs.map((l) => `${l.text} ${l.price > 0 ? '+' : ''}${l.price}`).join(' + ')}. About ${(pick1.p * 100).toFixed(0)}% to win, ${tokens[0].stake}.`);
if (pick2) lines.push(`30% boost: ${pick2.legs.map((l) => `${l.text} ${l.price > 0 ? '+' : ''}${l.price}`).join(' + ')}. ${am(pick2.D)}, about ${(pick2.p * 100).toFixed(0)}% to win, $10.`);
if (!pick1) lines.push('50% boost: nothing strong, skip it for now.');
if (!pick2) lines.push('30% boost: nothing strong, skip it.');
const body = (tokens.length ? 'Playoff boost picks ready. ' : 'Playoff boosts: ') + lines.join(' ') + ' Check price and minimum odds on the slip.';
if (DRY) { console.log('DRY RUN\n' + body); process.exit(0); }
if (tokens.length) fs.writeFileSync('bonus_today.json', JSON.stringify(out, null, 1));
// Dec 18 fix: push only when there are picks
if (NTFY && NOTIFY.alerts !== 'paused' && tokens.length) { try { await fetch(`https://ntfy.sh/${NTFY}`, { method: 'POST', body, headers: { Title: NOTIFY.title || 'Message', Priority: tokens.length ? 'high' : 'default', Click: (NOTIFY.app_url || 'https://random228967.github.io/Cbb-/') } }); console.log('ntfy sent'); } catch (e) { console.log('ntfy failed', e.message); } }
console.log('END credits left', left);
