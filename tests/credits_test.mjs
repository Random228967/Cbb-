// Credit limits: lower through Dec 31 2026, 3,000 again by themselves on Jan 1. node tests/credits_test.mjs
import { floors, comma } from '../auto/credits.mjs';
let bad = 0; const ck = (n, ok) => { console.log(ok ? 'ok  ' : 'FAIL', n); bad += ok ? 0 : 1; }, f = (t) => floors(Date.parse(t));
ck('Dec 31', f('2026-12-31T23:59:00Z').bet === 2500 && f('2026-12-31T23:59:00Z').prop === 2300); ck('Jan 1', f('2027-01-01T00:00:00Z').bet === 3000 && f('2027-01-01T00:00:00Z').prop === 3000); ck('comma', comma(2500) === '2,500');
process.exit(bad ? 1 : 0);
