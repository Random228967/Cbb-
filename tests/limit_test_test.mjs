// node tests/limit_test_test.mjs
import { limitLog } from '../auto/limit_test.mjs'; import fs from 'node:fs'; let bad = 0; const ck = (n, ok) => { console.log(ok ? 'ok  ' : 'FAIL', n); bad += ok ? 0 : 1; };
const dec = (o) => (o > 0 ? 1 + o / 100 : 1 + 100 / -o), t = Date.parse('2026-12-26T20:00:00Z'), day = '2026-12-26';
const R = (player, ev, o = {}) => ({ event_id: 'e', player, mk: 'player_points', side: 'Over', line: 9.5, commence_time: '2026-12-26T21:00:00Z', p_market: (1 + ev) / 2, mine: { book: 'draftkings', price: 100, edge: .4, link: 'x' }, books3: {}, ...o });
const led = { picks: [] }, go = (near, now = [], tt = t) => limitLog({ led, near, now, day, dec, t: tt }), arms = (p) => led.limit_test.filter((x) => x.player === p).map((x) => x.arm).join();
ck('live limit is the fair price', /const PRICE_GATE = 0;/.test(fs.readFileSync(new URL('../auto/fp_tab.mjs', import.meta.url), 'utf8')));
go([R('B', -.035), R('C', -.05), R('E', -.04)]);
ck('3.5% and exactly 4% worse are logged', arms('B') === '4' && arms('E') === '4'); ck('1% worse goes to the 3% paper arm only', go([R('H', -.01)]) === 1 && arms('H') === '3'); ck('5% worse is not', arms('C') === ''); ck('same prop is not logged twice', go([R('B', -.032)]) === 0);
go([], [R('B', -.025)]); ck('Bet Now later = left out', led.limit_test.filter((x) => x.player === 'B').every((x) => x.live)); go([], [R('F', 0)]); ck('Bet Now earlier = never logged', go([R('F', -.035)]) === 0);
ck('not inside 10 minutes of tip', go([R('G', -.035)], [], t + 55 * 60e3) === 0); ck('normal picks untouched', led.picks.length === 0); ck('no links or buttons saved', led.limit_test.every((x) => !x.books3 && !x.mine.link));
console.log('FAILED', bad); process.exit(bad ? 1 : 0);
