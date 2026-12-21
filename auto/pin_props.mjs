// Dec 21 (user: "check against the Pinnacle lines going forward"): Pinnacle's own player props (free public API, no Odds API credits).
// Information only: adds r.pin to a prop row; it never blocks or changes a bet recommendation.
//   r.pin = { line, over, under, lim, at, fair, ev }  fair = Pinnacle's no-vig chance of OUR side at OUR line; ev = value of our price against it
//   r.pin = null -> Pinnacle has no line for this player/stat right now
const HDR = { 'user-agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36', accept: 'application/json', origin: 'https://www.pinnacle.com', referer: 'https://www.pinnacle.com/' };
const API = 'https://guest.api.arcadia.pinnacle.com/0.1', LEAGUE = { NBA: 487, NFL: 889 };
const UNIT = [[/^points$/i, 'player_points'], [/^(total )?rebounds$/i, 'player_rebounds'], [/^assists$/i, 'player_assists'], [/three|3.?p(oin)?t/i, 'player_threes'],
  [/^pass(ing)? yards$/i, 'player_pass_yds'], [/^rush(ing)? yards$/i, 'player_rush_yds'], [/^receiving yards$/i, 'player_reception_yds']];
const VAR = { player_points: 2.2, player_rebounds: 1.3, player_assists: 1.4, player_threes: 1.3 };   // stat variance ~ k x mean (same as fp_tab)
const imp = (o) => (o < 0 ? -o / (-o + 100) : 100 / (o + 100)), dec = (o) => (o > 0 ? 1 + o / 100 : 1 + 100 / -o);
const get = async (u) => { for (let i = 0; i < 2; i++) { try { const r = await fetch(u, { headers: HDR, signal: AbortSignal.timeout(20000) }); if (r.ok) return await r.json(); } catch (e) { /* retry */ } await new Promise((z) => setTimeout(z, 1500)); } return null; };
export async function pinProps(sport, cn) {   // -> { ok, map: 'player|market' -> [{line, over, under, lim, start}] }
  const lg = LEAGUE[sport], [M, S] = await Promise.all([get(`${API}/leagues/${lg}/matchups`), get(`${API}/leagues/${lg}/markets/straight`)]);
  const map = new Map(); if (!Array.isArray(M) || !Array.isArray(S)) return { ok: false, map };
  const sp = new Map(M.filter((m) => m.type === 'special' && /player/i.test(m.special?.category || '')).map((m) => [m.id, m]));
  for (const k of S) {
    const m = sp.get(k.matchupId); if (!m || k.type !== 'total' || k.isAlternate || (k.status && k.status !== 'open')) continue;
    const mk = (UNIT.find(([re]) => re.test(String(m.units || '').replace(/([a-z])([A-Z])/g, '$1 $2').trim())) || [])[1]; if (!mk) continue;
    const nm = Object.fromEntries((m.participants || []).map((x) => [x.id, String(x.name).toLowerCase()])), o = {}; for (const x of k.prices || []) o[nm[x.participantId]] = x;
    if (!o.over || !o.under || !Number.isFinite(o.over.points)) continue;
    const key = cn(String(m.special.description || '').replace(/ Total .*$/, '')) + '|' + mk;
    (map.get(key) || map.set(key, []).get(key)).push({ line: o.over.points, over: o.over.price, under: o.under.price, lim: (k.limits || []).find((x) => x.type === 'maxRiskStake')?.amount ?? null, start: m.startTime });
  }
  return { ok: true, map };
}
export function pinCheck(r, P, cn) {
  const c = (P.map.get(cn(r.player) + '|' + r.mk) || []).find((x) => Math.abs(new Date(x.start) - new Date(r.commence_time)) < 6 * 3600e3); if (!c) return null;
  const po = imp(c.over) / (imp(c.over) + imp(c.under)), over = r.side === 'Over', d = Number(r.line) - c.line; let p = po;
  if (Math.abs(d) > 1e-9) {   // our line is off Pinnacle's: move its price by 0.6 x the normal model per point (slope measured on the books' own lines, Dec 21); NBA only, max 2 points
    if (!VAR[r.mk] || Math.abs(d) > 2) p = null; else p = Math.min(0.97, Math.max(0.03, po - 0.6 * 0.3989 * d / Math.sqrt(VAR[r.mk] * Math.max(c.line, 0.5) + (0.15 * c.line) ** 2)));
  }
  const fair = p == null ? null : over ? p : 1 - p, price = (r.mine || r.best || {}).price;
  return { line: c.line, over: c.over, under: c.under, lim: c.lim, at: new Date().toISOString(), fair: fair == null ? null : Number(fair.toFixed(3)), ev: fair == null || price == null ? null : Number((fair * dec(price) - 1).toFixed(3)) };
}
