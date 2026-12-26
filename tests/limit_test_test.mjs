// node tests/limit_test_test.mjs
import { limitLog } from '../auto/limit_test.mjs'; let bad = 0; const ck = (n, ok) => { console.log(ok ? 'ok  ' : 'FAIL', n); bad += ok ? 0 : 1; };
const dec = (o) => (o > 0 ? 1 + o / 100 : 1 + 100 / -o), t = Date.parse('2026-12-26T20:00:00Z'), day = '2026-12-26';
const R = (player, ev, o = {}) => ({ event_id: 'e', player, mk: 'player_points', side: 'Over', line: 9.5, commence_time: '2026-12-26T21:00:00Z', p_market: (1 + ev) / 2, mine: { book: 'draftkings', price: 100, edge: .4, link: 'x' }, books3: {}, ...o });
const led = { picks: [] }, go = (near, now = [], tt = t) => limitLog({ led, near, now, day, dec, t: tt }), arms = (p) => led.limit_test.filter((x) => x.player === p).map((x) => x.arm).join();
go([R('A', -.025), R('B', -.035), R('C', -.05), R('D', -.03), R('E', -.04)]);
ck('2.5% worse goes in both arms', arms('A') === '3,4'); ck('3.5% worse only in arm 4', arms('B') === '4'); ck('5% worse in none', arms('C') === ''); ck('exactly 3% and 4% count', arms('D') === '3,4' && arms('E') === '4');
ck('same prop is not logged twice', go([R('A', -.025)]) === 0); go([R('B', -.022)]); ck('price improves: joins arm 3 at the new price', arms('B') === '4,3');
go([], [R('A', 0)]); ck('Bet Now later = left out', led.limit_test.filter((x) => x.player === 'A').every((x) => x.live)); go([], [R('F', 0)]); ck('Bet Now earlier = never logged', go([R('F', -.03)]) === 0);
ck('not inside 10 minutes of tip', go([R('G', -.03)], [], t + 55 * 60e3) === 0); ck('normal picks untouched', led.picks.length === 0); ck('no links or buttons saved', led.limit_test.every((x) => !x.books3 && !x.mine.link));
console.log('FAILED', bad); process.exit(bad ? 1 : 0);
