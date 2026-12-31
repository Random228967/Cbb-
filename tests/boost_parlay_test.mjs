// node tests/boost_parlay_test.mjs : the three-leg builder uses three games, the same line as Pinnacle, and gets the arithmetic right.
import { legs, parlays, dec } from '../auto/boost_board.mjs'; import assert from 'node:assert';
const now = Date.now(), st = new Date(now + 5 * 3600e3).toISOString(), bk = (s, t) => Object.fromEntries(['draftkings', 'fanduel', 'betmgm', 'caesars', 'betrivers'].map((b) => [b, { m: null, s: b === 'draftkings' ? s : [s[0], -110, -110], t }]));
const g = (n, o = {}) => ({ lg: 'NBA', home: 'H' + n, away: 'A' + n, start: st, alt: bk([-3.5, -105, -115], [220.5, -110, -110]), sp: { '-3.5': [-108, -108] }, to: { 220.5: [-108, -108] }, flip: 0, ...o }), A = [1, 2, 3, 4].map((n) => g(n));
let L = legs(A, 'draftkings', now); assert(L.length && L[0].pick.endsWith('-3.5') && Math.abs(L[0].ev - (0.5 * dec(-105) - 1)) < 1e-3);
assert.equal(legs([g(1, { sp: { '-4.5': [-108, -108] }, to: {} })], 'draftkings', now).length, 0, 'other line at Pinnacle = no leg');
L = legs([g(1, { sp: { 3.5: [120, -140] }, flip: 1, to: {} })], 'draftkings', now); assert(L.every((x) => x.pick !== 'A1 +3.5'), 'flipped home and away'); 
const P = parlays(A, 'draftkings', now), b = P.bigger; assert.equal(new Set(b.legs.map((x) => x.game)).size, 3); const d = b.legs.reduce((a, x) => a * dec(x.price), 1), p = b.legs.reduce((a, x) => a * x.p, 1); assert(Math.abs(b.ev50 - (p * (1 + 1.5 * (d - 1)) - 1)) < 1e-3);
assert.equal(parlays(A.slice(0, 2), 'draftkings', now).bigger, null); console.log('PASS boost parlay builder');
