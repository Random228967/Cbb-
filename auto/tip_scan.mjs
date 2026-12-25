// Full NBA props re-scan about an hour before tip (user yes, Dec 25 2026). Decides if one game gets it now. Same daily props limit as before (4 credits a game); no rule, edge or stake changed.
// Each game gets it once. 4 credits stay reserved for every game not scanned yet today, so a re-scan never takes a later game's first scan. When the limit is reached, held props still get the smaller re-check.
export function tipScan({ on, id, soon, done, tipDone, games, used, cap, moreOk }) {
  if (!on || !soon || tipDone.includes(id)) return false;
  const waiting = games.filter((x) => x !== id && !done.includes(x)).length;
  return used + 4 + 4 * waiting <= cap && moreOk;
}
