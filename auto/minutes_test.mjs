// PAPER TEST (user yes, Jan 1 2027): would skipping NBA prop Unders help when the player has really been playing 5+ minutes more than he is projected for?
// WRITTEN BEFORE ANY RESULT. Nothing is skipped: bets, alerts, buttons, stakes and credits do not change. It only tags picks the ledger already logs and grades.
//  Pool: every NBA Under logged as a fp_ pick from Jan 2 2027 on (Bet Now ones are also marked min_bet), tagged before tip.
//  Flagged (min_up): average minutes in the last 3 games he played, minus the projected minutes used for the pick, is 5.0 or more.
//  Read ONCE at 100 graded flagged picks. Propose the skip only if (1) flagged picks lost money at the logged price, (2) their average value at the close is below the other Unders',
//  with the 90% range of the difference under 0, and (3) the model's log loss on Unders is better without them. Otherwise drop the idea. Any live change needs his yes.
//  Injuries: only as the projection, the official list and the prices had them when logged.
export const MIN_UP = 5;
// last3: { nick: { 'player name': minutes } } from nba_bump.py; cn = the scanner's name key; now = Bet Now rows of this run
export function minutesTag({ picks, last3, now, day, cn, t = Date.now() }) {
  let n = 0; if (!last3) return n;
  const bet = new Set((now || []).filter((r) => !r.paper_only).map((r) => `${r.event_id}|${r.player}|${r.mk}|${r.side}`));
  for (const p of picks) {
    if (!p.pick_id.startsWith(`fp_${day}_`) || p.side !== 'Under' || p.status !== 'OPEN' || !(new Date(p.commence_time).getTime() > t)) continue;
    if (bet.has(`${p.event_id}|${p.player}|${p.mk}|${p.side}`)) p.min_bet = true;
    if (p.min3 != null || !(Number(p.minutes) > 0)) continue;
    const nicks = String(p.game || '').split(' @ ').map((x) => cn(x).split(' ').pop()), m = nicks.map((k) => (last3[k] || {})[cn(p.player)]).find((x) => x != null);
    if (m == null) continue;
    p.min3 = m; p.min_up = m - Number(p.minutes) >= MIN_UP - 1e-9; n++;
  }
  return n;
}
