// node tests/tip_scan_test.mjs
import { tipScan } from '../auto/tip_scan.mjs'; let bad = 0; const ck = (n, ok) => { console.log(ok ? 'ok  ' : 'FAIL', n); bad += ok ? 0 : 1; };
const g = (n) => Array.from({ length: n }, (_, i) => 'g' + i), A = (o) => ({ on: true, id: 'g0', soon: true, done: g(5), tipDone: [], games: g(5), used: 20, cap: 64, moreOk: true, ...o });
ck('game near tip = full re-scan', tipScan(A())); ck('only in tip-watch runs', !tipScan(A({ on: false }))); ck('not hours before tip', !tipScan(A({ soon: false }))); ck('once per game', !tipScan(A({ tipDone: ['g0'] }))); ck('a game never scanned today is scanned too', tipScan(A({ done: [] , used: 0 })));
ck('credit reserve respected', !tipScan(A({ moreOk: false }))); ck('daily limit respected', !tipScan(A({ used: 61 })) && tipScan(A({ used: 60 }))); ck('keeps credits for first scans', !tipScan(A({ used: 52, done: g(5), games: g(8) })) && tipScan(A({ used: 48, games: g(8) })));
const night = (n) => { let used = 4 * n, k = 0; const t = []; for (const id of g(n)) if (tipScan(A({ id, done: g(n), games: g(n), tipDone: t, used }))) { used += 4; t.push(id); k++; } return k; }; ck('5 games: all; 8 games: all; 12 games: first 4', night(5) === 5 && night(8) === 8 && night(12) === 4);
console.log('FAILED', bad); process.exit(bad ? 1 : 0);
