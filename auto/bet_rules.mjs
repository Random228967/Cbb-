// Lowest edge (against Pinnacle's fair price) a scanner bet needs at one book. Used by ev_scan.mjs and line_back.mjs.
// Dec 31 2026, user yes: men's college TOTALS at DraftKings need 4%; FanDuel and Fanatics keep 2.5%. Live DraftKings totals were losing more to Pinnacle's close than FanDuel's (small samples).
export const DK_TOTAL_MIN = 0.04;
export const needEdge = (p, book, base) => (p.league === 'NCAAB' && p.mk === 't' && book === 'draftkings' ? Math.max(base, DK_TOTAL_MIN) : base);
