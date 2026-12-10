// Backtest of the live +EV scanner rule on historical SportsbookReview lines (per-book opening + closing prices, final scores).
// Same math as auto/ev_scan.mjs: fair = median no-vig probability of the OTHER books (basketball lines translated, max 3 pts;
// other sports exact line), need >= 4 other books, bet only at DraftKings / FanDuel / Fanatics, price -250..+250 (+300 soccer 3-way),
// EV between EV_MIN and 25%. One bet per game+market+side (best of your books).
// Two timings: OPEN (bet the opening numbers) and CLOSE (bet the last numbers before start).
// CLV for OPEN bets = closing no-vig consensus (all books, translated to your line) vs your price.
// usage: node backtest_ev.mjs <data dir>   (expects sbr/*.jsonl.gz legacy NCAAB and/or sbr2/<sport>/*.jsonl.gz)
import fs from 'node:fs'; import path from 'node:path'; import zlib from 'node:zlib';
const ROOT = process.argv[2] || 'data';
const MIN_OTHERS = 4, PRICE_LO = -250, PRICE_HI = 250;
const MINE = ['draftkings', 'fanduel', 'fanatics'];
const SPORTS = {
  'ncaa-basketball': { label: 'NCAAB', s: [0.033, 3], t: [0.026, 3] },
  'nba-basketball': { label: 'NBA', s: [0.030, 3], t: [0.022, 3] },
  'nhl-hockey': { label: 'NHL', s: [0, 0], t: [0, 0] },
  'english-premier-league': { label: 'EPL', three: true, s: [0, 0], t: [0, 0] },
};
const imp = (o) => (o < 0 ? -o / (-o + 100) : 100 / (o + 100));
const dec = (o) => (o > 0 ? 1 + o / 100 : 1 + 100 / -o);
const median = (a) => { const s = [...a].sort((x, y) => x - y), n = s.length; return n % 2 ? s[(n - 1) / 2] : (s[n / 2 - 1] + s[n / 2]) / 2; };
const okP = (p) => Number.isFinite(p) && Math.abs(p) >= 100 && Math.abs(p) <= 2000;

function fairA(cfg, mk, ents, L, skip) {
  const v = [];
  for (const [b, e] of ents) {
    if (b === skip) continue;
    if (mk === 'm') { v.push(imp(e[0]) / (imp(e[0]) + imp(e[1]))); continue; }
    const [slope, maxDiff] = cfg[mk];
    const d = L - e[0]; if (Math.abs(d) > maxDiff + 1e-9) continue;
    const p = imp(e[1]) / (imp(e[1]) + imp(e[2]));
    v.push(mk === 's' ? p + slope * d : p - slope * d);
  }
  return v.length >= (skip ? MIN_OTHERS : 3) ? { p: median(v), n: v.length } : null;
}
const nv3 = (e) => { const q = e.map(imp), t = q[0] + q[1] + q[2]; return q.map((x) => x / t); };
function fair3(ents, skip) {
  const v = ents.filter(([b]) => b !== skip).map(([, e]) => nv3(e));
  if (v.length < (skip ? MIN_OTHERS : 3)) return null;
  const m = [0, 1, 2].map((i) => median(v.map((x) => x[i]))), t = m[0] + m[1] + m[2];
  return { p3: m.map((x) => x / t), n: v.length };
}
const X_IDX = { home: 0, draw: 1, away: 2 };
function sidesOf(mk, e) {
  if (mk === 'x') return [['home', e[0], null], ['draw', e[1], null], ['away', e[2], null]];
  if (mk === 'm') return [['home', e[0], null], ['away', e[1], null]];
  if (mk === 's') return [['home', e[1], e[0]], ['away', e[2], -e[0]]];
  return [['over', e[1], e[0]], ['under', e[2], e[0]]];
}
function evFor(cfg, mk, ents, book, side) {
  const e = ents.find(([b]) => b === book)?.[1]; if (!e) return null;
  const gap = (mk === 's' || mk === 't') ? Math.abs(e[0] - median(ents.filter(([b]) => b !== book).map(([, x]) => x[0]))) : 0;
  if (mk === 'x') { const f3 = fair3(ents, book); if (!f3) return null; const p = f3.p3[X_IDX[side]], price = e[X_IDX[side]]; return { p, n: f3.n, price, line: null, gap: 0, ev: p * dec(price) - 1 }; }
  const f = fairA(cfg, mk, ents, mk === 'm' ? null : e[0], book); if (!f) return null;
  const sd = sidesOf(mk, e).find((x) => x[0] === side);
  const p = side === 'home' || side === 'over' ? f.p : 1 - f.p;
  return { p, n: f.n, price: sd[1], line: sd[2], gap, ev: p * dec(sd[1]) - 1 };
}
// closing consensus (all books) probability for a side at a given line
function closeFair(cfg, mk, ents, side, line) {
  if (mk === 'x') { const f3 = fair3(ents, null); return f3 ? f3.p3[X_IDX[side]] : null; }
  if (mk === 'm') { const f = fairA(cfg, mk, ents, null, null); return f ? (side === 'home' ? f.p : 1 - f.p) : null; }
  const L = mk === 's' ? (side === 'home' ? line : -line) : line;     // home-line / total space
  const f = fairA(cfg, mk, ents, L, null); if (!f) return null;
  return side === 'home' || side === 'over' ? f.p : 1 - f.p;
}
// entries per market from a stored book snapshot
function entry(mk, l) {
  if (!l) return null;
  if (mk === 's') return Number.isFinite(l.hs) && okP(l.hp) && okP(l.ap) ? [l.hs, l.hp, l.ap] : null;
  if (mk === 'm') return okP(l.hp) && okP(l.ap) ? [l.hp, l.ap] : null;
  if (mk === 't') return Number.isFinite(l.t) && okP(l.op) && okP(l.up) ? [l.t, l.op, l.up] : null;
  if (mk === 'x') return okP(l.hp) && okP(l.dp) && okP(l.ap) ? [l.hp, l.dp, l.ap] : null;
  return null;
}
function result(mk, side, line, hs, as) {   // 1 win, 0 loss, 0.5 push
  if (mk === 'm' || mk === 'x') { const w = hs > as ? 'home' : as > hs ? 'away' : 'draw'; if (mk === 'm' && w === 'draw') return 0.5; return w === side ? 1 : 0; }
  if (mk === 's') { const m = side === 'home' ? hs - as : as - hs; const c = m + line; return c > 0 ? 1 : c < 0 ? 0 : 0.5; }
  const tot = hs + as, c = side === 'over' ? tot - line : line - tot; return c > 0 ? 1 : c < 0 ? 0 : 0.5;
}

function load() {
  const out = [];
  const read = (f, sport) => { for (const l of zlib.gunzipSync(fs.readFileSync(f)).toString().split('\n')) if (l) out.push({ sport, g: JSON.parse(l) }); };
  const legacy = path.join(ROOT, 'sbr');
  const have2 = new Set();
  const d2 = path.join(ROOT, 'sbr2');
  if (fs.existsSync(d2)) for (const sp of fs.readdirSync(d2)) for (const f of fs.readdirSync(path.join(d2, sp))) { read(path.join(d2, sp, f), sp); if (sp === 'ncaa-basketball') have2.add(f); }
  if (fs.existsSync(legacy)) for (const f of fs.readdirSync(legacy)) if (!have2.has(f)) read(path.join(legacy, f), 'ncaa-basketball');
  return out;
}

const bets = [];
for (const { sport, g } of load()) {
  const cfg = SPORTS[sport]; if (!cfg) continue;
  if (!Number.isFinite(g.hs) || !Number.isFinite(g.as) || !/final/i.test(String(g.status || 'final'))) continue;
  if (g.hs === 0 && g.as === 0 && !cfg.three) continue;
  for (const mk of cfg.three ? ['x', 't'] : ['m', 's', 't']) {
    const snap = (sfx) => Object.entries(g.books).map(([b, B]) => [b, entry(mk, B[mk + sfx])]).filter(([, e]) => e);
    const O = snap('o'), C = snap('c');
    if (mk === 's' && [...O, ...C].some(([, e]) => Math.abs(e[0]) > 60)) continue;
    for (const [timing, ents] of [['open', O], ['close', C]]) {
      if (ents.length < MIN_OTHERS + 1) continue;
      for (const side of mk === 't' ? ['over', 'under'] : mk === 'x' ? ['home', 'draw', 'away'] : ['home', 'away']) {
        const cands = MINE.map((b) => [b, evFor(cfg, mk, ents, b, side)]).filter(([, x]) => x && x.price >= PRICE_LO && x.price <= (mk === 'x' ? 300 : PRICE_HI));
        const best = cands.sort((a, b) => b[1].ev - a[1].ev)[0]; if (!best) continue;
        const [book, x] = best; if (x.ev < 0.02 || x.ev > 0.25) continue;
        const r = result(mk, side, x.line, g.hs, g.as);
        const pnl = r === 1 ? dec(x.price) - 1 : r === 0 ? -1 : 0;
        let clv = null;
        if (timing === 'open' && C.length >= 3) { const cp = closeFair(cfg, mk, C, side, x.line); if (cp != null) clv = cp * dec(x.price) - 1; }
        bets.push({ sport: cfg.label, season: g.day.slice(0, 4) + (+g.day.slice(4, 6) >= 8 ? 'a' : 'b'), day: g.day, mk, side, timing, book, price: x.price, ev: x.ev, gap: x.gap, n: x.n, r, pnl, clv });
      }
    }
  }
}

function summ(list) {
  const n = list.length; if (!n) return null;
  const pnl = list.reduce((a, b) => a + b.pnl, 0), w = list.filter((b) => b.r === 1).length, l = list.filter((b) => b.r === 0).length;
  const mean = pnl / n, sd = Math.sqrt(list.reduce((a, b) => a + (b.pnl - mean) ** 2, 0) / Math.max(1, n - 1));
  const cl = list.filter((b) => b.clv != null);
  return { n, w, l, units: +pnl.toFixed(1), roi: +(100 * mean).toFixed(2), se: +(100 * sd / Math.sqrt(n)).toFixed(2), t: +(mean / (sd / Math.sqrt(n))).toFixed(2),
    avgEV: +(100 * list.reduce((a, b) => a + b.ev, 0) / n).toFixed(2),
    clv: cl.length ? +(100 * cl.reduce((a, b) => a + b.clv, 0) / cl.length).toFixed(2) : null, beat: cl.length ? Math.round(100 * cl.filter((b) => b.clv > 0).length / cl.length) : null };
}
const row = (name, list) => { const s = summ(list); if (!s) return; console.log(`${name.padEnd(34)} n=${String(s.n).padStart(5)} ${s.w}-${s.l}  units ${String(s.units).padStart(7)}  ROI ${String(s.roi).padStart(6)}% ±${s.se}  t=${s.t}  avgEV ${s.avgEV}%` + (s.clv != null ? `  CLV ${s.clv}% beat ${s.beat}%` : '')); };
const band = (lo, hi) => (b) => b.ev >= lo && b.ev < hi;
for (const timing of ['open', 'close']) {
  const T = bets.filter((b) => b.timing === timing);
  console.log(`\n===== bet at ${timing.toUpperCase()} =====`);
  row('EV 5%+ (live rule)', T.filter(band(0.05, 1)));
  row('EV 2-5% (passes)', T.filter(band(0.02, 0.05)));
  row('EV 3-5%', T.filter(band(0.03, 0.05)));
  row('EV 5-8%', T.filter(band(0.05, 0.08)));
  row('EV 8%+', T.filter(band(0.08, 1)));
  for (const sp of [...new Set(T.map((b) => b.sport))]) {
    row(`  ${sp} 5%+`, T.filter((b) => b.sport === sp && b.ev >= 0.05));
    for (const mk of ['m', 's', 't', 'x']) row(`    ${sp} ${mk} 5%+`, T.filter((b) => b.sport === sp && b.mk === mk && b.ev >= 0.05));
  }
  for (const se of [...new Set(T.map((b) => b.season))].sort()) row(`  season ${se} 5%+`, T.filter((b) => b.season === se && b.ev >= 0.05));
}
fs.writeFileSync('bets.json', JSON.stringify(bets));
