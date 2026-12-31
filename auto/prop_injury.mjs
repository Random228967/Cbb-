// NBA prop injury hold, rewritten Dec 25 (user yes: "I don't like the injury rule, it's too restrictive").
//  1. The player himself questionable or out: hold (unchanged).
//  2. A questionable or newly out TEAMMATE holds the prop only if he normally plays 20+ minutes (last 8 games) or is projected for 20+ today.
//  3. Opponents never hold a prop; they are shown as a note.
//  4. A teammate hold is settled once the game is within SETTLE_MIN minutes of tip (runs every half hour), not at 5 PM.
// Price limit, edge rule and stake are unchanged. If usual minutes could not be loaded, every questionable teammate holds (the careful side).
export const REG_MIN = 20, SETTLE_MIN = 75;
export const nickKey = (x) => String(x || '').toLowerCase().replace(/[^a-z ]/g, ' ').trim().split(/\s+/).pop();
export const tipSoon = (t, now = Date.now()) => { const m = (new Date(t).getTime() - now) / 60e3; return m > 0 && m <= SETTLE_MIN; };
// avgs: { nick: { 'player name': minutes } } from nba_bump.py; projMin(name) -> today's projected minutes or null
export function split({ me, teams, avgs, projMin }) {
  const side = Object.keys(teams).find((k) => avgs && avgs[k] && avgs[k][me] != null) || null, hold = { q: [], fresh: [] }, note = [], all = [];
  for (const [k, list] of Object.entries(teams)) for (const e of list) {
    if (e.name === me) continue; all.push(e);
    const known = avgs && avgs[k] && Object.keys(avgs[k]).length > 0, usual = Math.max(known ? Number(avgs[k][e.name]) || 0 : 0, Number(projMin(e.name)) || 0);
    if (side && k !== side) { note.push(e.label); continue; }                 // opponent
    if (side && known && usual < REG_MIN) { note.push(e.label); continue; }   // teammate who barely plays
    (e.kind === 'question' ? hold.q : hold.fresh).push(e.label);
  }
  return { side, hold, note, all };
}
// Dec 31 (user yes): a prop held for a questionable teammate who plays 20+ minutes, and cleared less than 2 hours before tip, is a paper pick, not a bet
// (his bets of that kind went 3-9 against 16-14 for his other late bets; study LATE1). Cleared earlier than that = a normal bet, and it stays one.
// e = what is remembered for this prop ({ held, cleared } ms) or undefined. question = such a teammate is questionable right now. Returns { e, paper }.
export const LATE_CLEAR_MIN = 120;
export function lateClear(e, { state, question, tip, now = Date.now() }) {
  if (state === 'wait' && question) return { e: { held: now }, paper: false };          // on hold (again)
  if (state === 'now' && question && !e) e = { held: now };                              // first seen close to tip and still open
  if (state !== 'now' || !e) return { e, paper: false };
  if (!e.cleared) e = { ...e, cleared: now };
  return { e, paper: tip - e.cleared < LATE_CLEAR_MIN * 60e3 };
}
