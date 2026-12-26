// Odds API balance, read for free (/v4/sports costs 0 credits). Dec 26 2026 fix: jobs were judging the 3,000 floor on a number saved by another job's last paid call
// (ev_ledger said 3,787 when 3,576 were really left), and a number saved at the floor would have kept blocking checks after the reset on the 1st.
export async function balance() {   // -> credits left, or null when the read fails (callers then use their stored number)
  if (!process.env.ODDS_API_KEY) return null;
  try { const r = await fetch(`https://api.the-odds-api.com/v4/sports/?apiKey=${encodeURIComponent(process.env.ODDS_API_KEY)}`, { signal: AbortSignal.timeout(15000) }); const h = r.headers.get('x-requests-remaining'), v = h == null || h === '' ? NaN : Number(h); return r.ok && Number.isFinite(v) ? v : null; } catch (e) { return null; }
}
