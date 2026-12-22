// PAPER TEST ONLY (Dec 22 2026, S5/C2): NBA props where DraftKings / FanDuel / Fanatics is out of step with the other books. Never bets, never alerts, no extra credits:
// it reads the same responses fp_tab.mjs already pays for. Rule frozen from research/model_study/price_search.py (backtest Oct 20 - Dec 12: n=968, +9.4% [+4.7,+14.1];
// holdout Dec 13-20: n=153, +4.0% [-4.5,+13.8]). Fair = median implied average of the OTHER books (3+), moved to our line. Pick = price * fair - 1 >= 5%, price 1.40-4.00.
import fs from 'node:fs';
const FILE = 'gap_ledger.json', MINE = ['draftkings', 'fanduel', 'fanatics'], VK = { player_points: 2.2, player_rebounds: 1.3, player_assists: 1.4, player_threes: 1.3 }, BOX = { player_points: 'PTS', player_rebounds: 'REB', player_assists: 'AST', player_threes: '3PT' };
const dec = (o) => (o > 0 ? 1 + o / 100 : 1 + 100 / -o), med = (a) => { const s = [...a].sort((x, y) => x - y), n = s.length; return n % 2 ? s[(n - 1) / 2] : (s[n / 2 - 1] + s[n / 2]) / 2; };
const Phi = (z) => { const t = 1 / (1 + 0.2316419 * Math.abs(z)), d = 0.3989423 * Math.exp(-z * z / 2), p = d * t * (0.3193815 + t * (-0.3565638 + t * (1.781478 + t * (-1.821256 + t * 1.330274)))); return z > 0 ? 1 - p : p; };
const inv = (p) => { let a = -5, b = 5; for (let i = 0; i < 40; i++) { const m = (a + b) / 2; if (Phi(m) < p) a = m; else b = m; } return (a + b) / 2; };
const sd = (m, k) => Math.sqrt(k * Math.max(m, 0.3) + (0.15 * m) ** 2), mu = (L, po, k) => { let m = L; const z = inv(Math.min(0.97, Math.max(0.03, po))); for (let i = 0; i < 4; i++) m = L + z * sd(m, k); return m; };
export function mains(j, mk, pin, cn) {   // player -> book -> { L, po, o, u } (each book's two-sided line closest to 50/50; books whose own lines contradict each other are dropped)
  const P = {}; for (const B of j.bookmakers || []) { const m = (B.markets || []).find((x) => x.key === mk); if (!m) continue; for (const o of m.outcomes || []) if (o.point != null) ((((P[o.description] ||= {})[B.key]) ||= {})[o.point] ||= {})[o.name] = dec(o.price); }
  const out = {}; for (const [pl, Bk] of Object.entries(P)) { const r = (out[pl] = {});
    for (const [b, LS] of Object.entries(Bk)) { const a = Object.entries(LS).filter(([, x]) => x.Over && x.Under).map(([L, x]) => ({ L: Number(L), po: (1 / x.Over) / (1 / x.Over + 1 / x.Under), o: x.Over, u: x.Under })).sort((x, y) => x.L - y.L); if (!a.length || a.some((x, i) => i && x.po >= a[i - 1].po - 0.005)) continue; r[b] = a.reduce((x, y) => (Math.abs(y.po - 0.5) < Math.abs(x.po - 0.5) ? y : x)); }
    const q = pin && (pin.map.get(cn(pl) + '|' + mk) || []).find((x) => Math.abs(new Date(x.start) - new Date(j.commence_time)) < 6 * 3600e3); if (q) { const o = dec(q.over), u = dec(q.under); r.pinnacle = { L: q.line, po: (1 / o) / (1 / o + 1 / u), o, u }; } }
  return out;
}
// S9 (Dec 22): Over at one of your books + Under at another with a locked profit (line on the Under >= line on the Over). Paper log only.
export function arbs(j) { const out = [];
  for (const mk of Object.keys(VK)) { const P = {}; for (const B of (j.bookmakers || []).filter((x) => MINE.includes(x.key))) { const m = (B.markets || []).find((x) => x.key === mk); if (!m) continue; for (const o of m.outcomes || []) if (o.point != null) (((P[o.description] ||= {})[B.key] ||= {})[o.point] ||= {})[o.name] = dec(o.price); }
    for (const [pl, Bk] of Object.entries(P)) { let r = null; for (const [b1, A] of Object.entries(Bk)) for (const [b2, Z] of Object.entries(Bk)) { if (b1 === b2) continue; for (const [L1, x] of Object.entries(A)) for (const [L2, y] of Object.entries(Z)) if (x.Over && y.Under && Number(L2) >= Number(L1)) { const c = 1 / x.Over + 1 / y.Under; if (c < 0.995 && c > 0.8 && (!r || c < r.c)) r = { c, player: pl, mk, over: [b1, Number(L1), x.Over], under: [b2, Number(L2), y.Under] }; } }
      if (r) out.push({ ...r, lock: Number((1 / r.c - 1).toFixed(4)) }); } }
  return out; }
export function find(j, pin, cn) { const F = [];
  for (const [mk, k] of Object.entries(VK)) for (const [pl, B] of Object.entries(mains(j, mk, pin, cn))) for (const b of MINE) { const q = B[b], oth = Object.keys(B).filter((c) => c !== b); if (!q || oth.length < 3) continue;
    const m = med(oth.map((c) => mu(B[c].L, B[c].po, k))), fo = 1 - Phi((q.L - m) / sd(m, k)), ln = med(oth.map((c) => B[c].L));
    for (const side of ['Over', 'Under']) { const pr = side === 'Over' ? q.o : q.u, fair = side === 'Over' ? fo : 1 - fo, ev = fair * pr - 1; if (ev >= 0.05 && pr >= 1.4 && pr <= 4) F.push({ player: pl, mk, book: b, line: q.L, side, price: Number(pr.toFixed(3)), fair: Number(fair.toFixed(4)), ev: Number(ev.toFixed(4)), line_gap: Number(((ln - q.L) * (side === 'Over' ? 1 : -1)).toFixed(1)), n_other: oth.length, pin: !!B.pinnacle }); } }
  return F; }
const load = () => { try { return JSON.parse(fs.readFileSync(FILE, 'utf8')); } catch (e) { return { schema: 'gap_test_v1', note: 'PAPER TEST: off-market NBA props at your books. Never bets, never alerts.', picks: [], scans: {} }; } };
export function observe(events, pin, cn) {   // events = Odds API event-odds responses fetched this run
  const led = load(), now = new Date().toISOString(), day = now.slice(0, 10); let n = 0;
  for (const j of events) { const h = (new Date(j.commence_time) - Date.now()) / 3600e3; if (h <= 0) continue;
    for (const p of led.picks.filter((x) => x.event_id === j.id && x.status === 'OPEN')) { const B = mains(j, p.mk, pin, cn)[p.player]; if (!B) continue; const all = Object.values(B); if (all.length < 3) continue; const m = med(all.map((x) => mu(x.L, x.po, VK[p.mk]))), f = 1 - Phi((p.line - m) / sd(m, VK[p.mk])), q = B[p.book]; p.last_at = now; p.last_ev = Number(((p.side === 'Over' ? f : 1 - f) * p.price - 1).toFixed(4)); p.last_there = !!q && q.L === p.line && (p.side === 'Over' ? q.o : q.u) >= p.price - 0.03; }
    { led.arbs ||= []; const A = arbs(j), k = (a) => `${j.id}|${a.player}|${a.mk}|${a.over[0]}${a.over[1]}|${a.under[0]}${a.under[1]}`; for (const old of led.arbs.filter((x) => x.event_id === j.id)) { const a = A.find((x) => k(x) === old.id); old.looks = (old.looks || 1) + 1; if (a) { old.seen_again = now; old.lock_again = a.lock; } }
      for (const a of A) if (!led.arbs.some((x) => x.id === k(a))) led.arbs.push({ id: k(a), event_id: j.id, game: `${j.away_team} @ ${j.home_team}`, commence_time: j.commence_time, hours: Number(h.toFixed(1)), ...a, at: now }); }
    if (h < 0.5 || h > 10) continue; led.scans[day] = (led.scans[day] || 0) + 1;
    for (const f of find(j, pin, cn).sort((a, b) => b.ev - a.ev)) { const id = `gap_${j.id}_${cn(f.player).replace(/ /g, '-')}_${f.mk}_${f.side}`; if (led.picks.some((x) => x.pick_id === id)) continue; led.picks.push({ pick_id: id, event_id: j.id, game: `${j.away_team} @ ${j.home_team}`, commence_time: j.commence_time, hours: Number(h.toFixed(1)), ...f, logged_at: now, status: 'OPEN', pnl: 0 }); n++; } }
  fs.writeFileSync(FILE, JSON.stringify(led)); console.log(`gap paper test: ${n} new, ${led.picks.length} total`);
}
export function grade(stats, etDay, cn) { const led = load(); let n = 0;
  for (const p of led.picks) { if (p.status !== 'OPEN' || Date.now() - new Date(p.commence_time) < 4 * 3600e3) continue; const s = stats[`${etDay(new Date(p.commence_time)).replace(/-/g, '')}|${cn(p.player)}`], v = s ? s[BOX[p.mk]] : null; if (!Number.isFinite(v)) { if (Date.now() - new Date(p.commence_time) > 48 * 3600e3) p.status = 'VOID'; continue; }
    const m = p.side === 'Over' ? v - p.line : p.line - v; p.result_stat = v; p.status = m > 0 ? 'WIN' : m < 0 ? 'LOSS' : 'PUSH'; p.pnl = m > 0 ? Number((p.price - 1).toFixed(3)) : m < 0 ? -1 : 0; n++; }
  if (led.picks.length) fs.writeFileSync(FILE, JSON.stringify(led)); console.log(`gap paper test: ${n} graded`); }
export const openDays = (etDay) => [...new Set(load().picks.filter((p) => p.status === 'OPEN' && Date.now() - new Date(p.commence_time) > 4 * 3600e3).map((p) => etDay(new Date(p.commence_time)).replace(/-/g, '')))];
