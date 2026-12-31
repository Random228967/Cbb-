// Odds API balance, read for free (/v4/sports costs 0 credits). Dec 26 2026 fix: jobs were judging the 3,000 floor on a number saved by another job's last paid call
// (ev_ledger said 3,787 when 3,576 were really left), and a number saved at the floor would have kept blocking checks after the reset on the 1st.
export async function balance() {   // -> credits left, or null when the read fails (callers then use their stored number)
  if (!process.env.ODDS_API_KEY) return null;
  try { const r = await fetch(`https://api.the-odds-api.com/v4/sports/?apiKey=${encodeURIComponent(process.env.ODDS_API_KEY)}`, { signal: AbortSignal.timeout(15000) }); const h = r.headers.get('x-requests-remaining'), v = h == null || h === '' ? NaN : Number(h); return r.ok && Number.isFinite(v) ? v : null; } catch (e) { return null; }
}
// Credit limits. User yes, Dec 27 2026: 2,500 instead of 3,000 through Dec 31 (the balance starts over on Jan 1), back to 3,000 by itself after that.
// BET_FLOOR = scanner and Totals live checks. PROP_FLOOR = props and boosts: 2,600 until Dec 31, when he said yes to 2,300 for that day (props were stuck at 2,597 and the balance starts over at 7 PM ET). Paper tests keep their own 3,000.
// Dec 31 2026, 3:35 PM ET (user: "No reason to be left with credits right?"): what is left at the reset is lost, so bets may use nearly all of it. Lasts until 7 AM ET Jan 1, in case the reset comes later than 7 PM ET (the provider gives no hour).
export const LAST_CALL = [Date.UTC(2026, 11, 31, 20, 30), Date.UTC(2027, 0, 1, 12)];
export const lastCall = (now = Date.now()) => now >= LAST_CALL[0] && now < LAST_CALL[1];
export const floors = (now = Date.now()) => lastCall(now) ? { bet: 50, prop: 150 } : now < Date.UTC(2027, 0, 1) ? { bet: 2500, prop: 2300 } : { bet: 3000, prop: 3000 };
// Daily props caps for the rest of Dec 31 (ET day): the normal ones were almost used up by 3 PM.
export const lastCallCap = (cap, high, now = Date.now()) => (now >= LAST_CALL[0] && now < Date.UTC(2027, 0, 1, 5) ? Math.max(cap, high) : cap);
export const { bet: BET_FLOOR, prop: PROP_FLOOR } = floors();
// Dec 28 2026 (user: "miss as few bets as possible due to reduced credits"): until the Jan 1 reset, props spend only on scans that can become a bet.
export const lean = (now = Date.now()) => now < Date.UTC(2027, 0, 1);
export const nflPropCap = (cap, now) => (lean(now) ? 0 : cap);      // NFL ranking props are paper only
export const paidCloseCap = (cap, now) => (lean(now) ? 0 : cap);    // closing prices for the record; Pinnacle's free close is still saved
// May props buy another 4-credit game past the old 35-a-day cap? Normally 40 credits a day stay reserved for the live bet checks. Until Jan 1 those checks have their own last 100 credits (BET_FLOOR), so no second reserve is held back.
export const propsMoreOk = ({ used, left, base, floor, days, now }) => used + 4 <= base || (left != null && (lean(now) ? left - 4 >= floor : left > floor + 40 * days));
// Daily live checks for the college opener jobs (user yes, Dec 28 2026): night-before 6 -> 30, early 4 -> 20, from the Jan 1 reset. 1 credit a check.
export const openerCap = (before, after, now = Date.now()) => (lean(now) ? before : after);
export const comma = (n) => String(n).replace(/\B(?=(\d{3})+$)/g, ',');
