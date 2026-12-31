// Lowest edge (against Pinnacle's fair price) a scanner bet needs at one book. Used by ev_scan.mjs and line_back.mjs.
// Dec 31 2026, user yes: men's college TOTALS at DraftKings need 4%; FanDuel and Fanatics keep 2.5%. Live DraftKings totals were losing more to Pinnacle's close than FanDuel's (small samples).
export const DK_TOTAL_MIN = 0.04;
export const needEdge = (p, book, base) => (p.league === 'NCAAB' && p.mk === 't' && book === 'draftkings' ? Math.max(base, DK_TOTAL_MIN) : base);
// Dec 31 2026, user: "If we have a big advantage on a bet tell me to bet more". Men's college totals only, checked live at the book, both methods agreeing, 6% to 15% over Pinnacle's fair price: 1.5 units ($45).
// Why only these: in our saved prices the 6%+ totals were the ones that beat Pinnacle's close (small samples). Over 15% is usually a stale number, so it stays a normal bet.
export const BIG_EDGE = 0.06, BIG_MAX = 0.15, BIG_U = 1.5;
export const bigBet = ({ league, mk, kind, verified, edge }) => league === 'NCAAB' && mk === 't' && kind === 'full' && verified === true && edge >= BIG_EDGE && edge <= BIG_MAX;
// NBA prop stake: $30 when notify.json nba_props_stake is "full" or until nba_props_full_until, else $15.
export const propsFull = (n, now = Date.now()) => n?.nba_props_stake === 'full' || now < (Date.parse(n?.nba_props_full_until || '') || 0);
