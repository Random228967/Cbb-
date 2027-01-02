// node tests/minutes_test_test.mjs
import { minutesTag } from '../auto/minutes_test.mjs'; import fs from 'node:fs'; import { propsFull } from '../auto/bet_rules.mjs';
let bad = 0; const ck = (n, ok) => { console.log(ok ? 'ok  ' : 'FAIL', n); bad += ok ? 0 : 1; };
const cn = (x) => x.toLowerCase().replace(/[^a-z ]/g, '').trim(), t = Date.parse('2027-01-02T20:00:00Z'), day = '2027-01-02';
const P = (player, o = {}) => ({ pick_id: `fp_${day}_${player}`, event_id: 'e', player, mk: 'player_points', side: 'Under', minutes: 24, game: 'New York Knicks @ Miami Heat', commence_time: '2027-01-03T00:00:00Z', status: 'OPEN', ...o });
const last3 = { heat: { 'big role': 29, 'same role': 28.9 }, knicks: { 'over guy': 35 } }, go = (picks, now = [], l = last3) => minutesTag({ picks, last3: l, now, day, cn, t });
const a = P('Big Role'), b = P('Same Role'), c = P('Over Guy', { side: 'Over' }), d = P('No Data'), e = P('Big Role', { commence_time: '2027-01-02T19:00:00Z' }), f = P('Big Role', { status: 'WIN' }), before = JSON.stringify(a);
ck('two Unders tagged', go([a, b, c, d, e, f], [a]) === 2); ck('exactly 5 more = flagged', a.min_up === true && a.min3 === 29); ck('4.9 more = not flagged', b.min_up === false);
ck('Overs, no data, started and graded picks untouched', [c, d, e, f].every((x) => x.min3 === undefined)); ck('Bet Now is marked', a.min_bet === true && !b.min_bet);
last3.heat['big role'] = 10; ck('the first tag stays', go([a]) === 0 && a.min_up); ck('no minutes list = no tags', go([P('Big Role')], [], null) === 0);
ck('nothing else on the pick changes', JSON.stringify(Object.fromEntries(Object.entries(a).filter(([k]) => !/^min(3|_up|_bet)$/.test(k)))) === before);
ck('NBA props are $15', !propsFull(JSON.parse(fs.readFileSync(new URL('../auto/notify.json', import.meta.url), 'utf8'))));
console.log('FAILED', bad); process.exit(bad ? 1 : 0);
