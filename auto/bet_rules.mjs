// Lowest edge (against Pinnacle's fair price) a scanner bet needs at one book. Used by ev_scan.mjs and line_back.mjs.
// Dec 31 2026, user yes: men's college TOTALS need 4% at every book (was 2.5%; for part of that day only DraftKings needed 4%). Alerts under 4% did worse than Pinnacle's close, 4%+ about held it (small samples, recheck at 30 new alerts).
export const TOTAL_MIN = 0.04;
export const needEdge = (p, book, base) => (p.league === 'NCAAB' && p.mk === 't' ? Math.max(base, TOTAL_MIN) : base);
// Dec 31 2026, user: "If we have a big advantage on a bet tell me to bet more". Men's college totals only, checked live at the book, both methods agreeing, 6% to 15% over Pinnacle's fair price: 1.5 units ($45).
// Why only these: in our saved prices the 6%+ totals were the ones that beat Pinnacle's close (small samples). Over 15% is usually a stale number, so it stays a normal bet.
// Jan 1 2027, user yes: switched OFF, and scanner college totals are half bets ($15) until 30 alerts under the 4% rule beat Pinnacle's close on average (they were about 2% worse, n=31).
export const BIG_ON = false, TOTAL_U = 0.5;
export const BIG_EDGE = 0.06, BIG_MAX = 0.15, BIG_U = 1.5;
export const totalStake = (p, u) => (p.league === 'NCAAB' && p.mk === 't' ? Math.min(u, TOTAL_U) : u);
export const bigBet = ({ league, mk, kind, verified, edge }) => BIG_ON && league === 'NCAAB' && mk === 't' && kind === 'full' && verified === true && edge >= BIG_EDGE && edge <= BIG_MAX;
// NBA prop stake: $30 when notify.json nba_props_stake is "full" or until nba_props_full_until, else $15.
// NBA props picked from the FantasyPros number: paper only unless notify.json nba_fp_props is "live" (user, Dec 31 2026).
export const fpPaper = (n) => n?.nba_fp_props !== 'live';
export const propsFull = (n, now = Date.now()) => n?.nba_props_stake === 'full' || now < (Date.parse(n?.nba_props_full_until || '') || 0);
