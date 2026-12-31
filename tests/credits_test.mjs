// Credit limits: lower through Dec 31 2026, 3,000 again by themselves on Jan 1. node tests/credits_test.mjs
import { floors, comma, lastCallCap } from '../auto/credits.mjs';
let bad = 0; const ck = (n, ok) => { console.log(ok ? 'ok  ' : 'FAIL', n); bad += ok ? 0 : 1; }, f = (t) => floors(Date.parse(t));
ck('Dec 31 before the last call', f('2026-12-31T20:29:00Z').bet === 2500 && f('2026-12-31T20:29:00Z').prop === 2300); ck('last call: bets may use nearly all', f('2026-12-31T23:59:00Z').bet === 50 && f('2026-12-31T23:59:00Z').prop === 150); ck('still low if the reset is late', f('2027-01-01T03:00:00Z').bet === 50); ck('3,000 again from 7 AM ET Jan 1', f('2027-01-01T12:00:00Z').bet === 3000 && f('2027-01-01T12:00:00Z').prop === 3000);
ck('props caps tonight only', lastCallCap(64, 160, Date.parse('2026-12-31T22:00:00Z')) === 160 && lastCallCap(64, 160, Date.parse('2027-01-01T04:59:00Z')) === 160 && lastCallCap(64, 160, Date.parse('2027-01-01T05:00:00Z')) === 64); ck('comma', comma(2500) === '2,500');
process.exit(bad ? 1 : 0);
