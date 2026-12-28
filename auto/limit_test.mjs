// PAPER TEST (user, Dec 26 2026: "Test 3% and 4%"): NBA props that pass every Bet Now rule except the live price limit. Never a bet, an alert or a button, and it spends no credits.
// Dec 26, later the same day: the user made 3% the live limit, so only arm 4 (3-4% worse than the US books' no-vig price) still runs on paper. Logged at the first price-checked look.
// Kept in fp_ledger.json under limit_test (never in picks), so no record, alert or credit count reads it. A prop that is Bet Now under the live rule that day is left out (live: true).
// Dec 28 (user: only bets worth making now): the live rule is a price at or above fair, at the US books and at Pinnacle. What the old 3% limit would have bet goes on as arm 3, on paper; arm 4 stays 3-4% worse.
export const ARMS = [3, 4];
export const worse = (r, dec) => (r.p_market == null || !r.mine ? null : r.p_market * dec(r.mine.price) - 1);
const id = (day, r) => `${day}|${r.event_id}|${r.player}|${r.mk}|${r.side}`;
const KEEP = ['sport', 'game', 'commence_time', 'event_id', 'player', 'team', 'mk', 'stat', 'line', 'side', 'proj', 'minutes', 'gap', 'p_model', 'p_market', 'edge', 'n_books', 'priced_at', 'bumped'];
export function limitLog({ led, near, now, day, dec, t = Date.now() }) {   // near = rows held only by the price limit this run; now = Bet Now rows
  const S = (led.limit_test ||= []), live = (led.limit_live ||= {}); for (const d of Object.keys(live)) if (d < day) delete live[d];
  const L = (live[day] ||= []); let n = 0;
  for (const r of now) { const k = id(day, r); if (!L.includes(k)) L.push(k); for (const p of S) if (p.key === k) p.live = true; }
  for (const r of near) {
    const k = id(day, r), ev = worse(r, dec); if (ev == null || L.includes(k) || new Date(r.commence_time) - t < 10 * 60e3) continue;
    for (const a of ARMS) {
      if (ev < -a / 100 - 1e-9 || (a === 4 && ev >= -0.03 - 1e-9) || S.some((p) => p.key === k && p.arm === a)) continue;
      const o = {}; for (const f of KEEP) if (r[f] !== undefined) o[f] = r[f];
      S.push({ pick_id: `lim${a}_${k}`, key: k, arm: a, ...o, mine: { book: r.mine.book, name: r.mine.name, price: r.mine.price, edge: r.mine.edge }, ev: Number(ev.toFixed(4)), logged_at: new Date(t).toISOString(), status: 'OPEN', pnl: 0 }); n++;
    }
  }
  return n;
}
