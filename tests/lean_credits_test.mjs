// Dec 28 2026: until the Jan 1 reset, props credits go only to scans that can become a bet.
import assert from 'node:assert';
import { propsMoreOk as m, nflPropCap, paidCloseCap, lean } from '../auto/credits.mjs';
const D = Date.UTC(2026, 11, 30), J = Date.UTC(2027, 0, 1), b = { base: 35, floor: 2600, days: 2 };
assert(lean(D) && lean(J - 1) && !lean(J));
assert.equal(nflPropCap(6, D), 0); assert.equal(nflPropCap(6, J), 6); assert.equal(paidCloseCap(10, D), 0); assert.equal(paidCloseCap(10, J), 10);
assert(m({ ...b, used: 40, left: 2650, now: D })); assert(m({ ...b, used: 40, left: 2604, now: D })); assert(!m({ ...b, used: 40, left: 2603, now: D })); assert(!m({ ...b, used: 40, left: null, now: D }));
assert(!m({ base: 35, floor: 3000, days: 2, used: 40, left: 3080, now: J })); assert(m({ base: 35, floor: 3000, days: 2, used: 40, left: 3081, now: J })); assert(m({ ...b, used: 31, left: 2600, now: J }));
console.log('lean credits: all passed');
