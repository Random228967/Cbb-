// The one-tap bonus reader on made-up promo screens. node tests/promo_text_test.mjs
import assert from 'node:assert'; import { readPromos, mergePromos } from '../auto/promo_text.mjs';
const A = readPromos('9:41\nDraftKings\nPromos\nNBA 30% Profit Boost\nStraight bets only. Min odds -200. Max bet $25\nExpires Jan 1, 11:59 PM\nOpt in\n50% SGP Profit Boost\nNFL same game parlay, 3+ legs, +300 or longer. Max wager $10');
assert.equal(A.book, 'DraftKings'); assert.equal(A.offers.length, 2);
assert.deepEqual([A.offers[0].pct, A.offers[0].lg, A.offers[0].type, A.offers[0].min_odds, A.offers[0].max], [30, 'NBA', 'single', -200, 25]); assert.match(A.offers[0].ends, /Jan 1/);
assert.deepEqual([A.offers[1].pct, A.offers[1].lg, A.offers[1].type, A.offers[1].legs, A.offers[1].min_odds, A.offers[1].max], [50, 'NFL', 'sgp', 3, 300, 10]);
const B = readPromos('Rewards\nNo Sweat Bet\nGet up to $20 back in bonus bets'); assert.equal(B.book, null); assert.equal(B.offers[0].kind, 'nosweat'); assert.equal(B.offers[0].pct, null); assert.equal(B.offers[0].lg, null);
assert.equal(readPromos('FanDuel\n30% Profit Boost used\nWager: $25.00 To Pay: $60\nBet ID: O/123'), null);   // a boosted bet is a bet
assert.equal(readPromos('My Activity\nUnder 7.5\nOpen'), null); assert.equal(readPromos('Weather 41'), null);
assert.equal(readPromos('FanDuel\nLive NBA 25% Profit Boost\nin-game only').offers[0].live, true);
const C = readPromos('FanDuel\nNBA\n30% Profit Boost\nNHL\n25% Profit Boost'); assert.deepEqual(C.offers.map((o) => o.lg), ['NBA', 'NHL']);
const m = mergePromos({ day: '2027-01-01', offers: [] }, A, '2027-01-01', 'x'); assert.equal(m.added, 2); assert.equal(mergePromos(m.P, A, '2027-01-01', 'y').added, 0); assert.equal(mergePromos(m.P, B, '2027-01-02', 'z').P.offers.length, 1);
console.log('PASSED');
