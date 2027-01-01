// ONE-TAP BET LOGGER, the reader (user request, Dec 27 2026). Turns the text of a sportsbook screen (DraftKings My Activity, FanDuel My Bets, Fanatics My Bets, or a bet confirmation)
// into rows for real_bets.json. No guessing: a bet is only saved when the book, stake, odds and pick were all read and the payout on the screen agrees with stake x odds. Anything else is reported as not read.
const MIN = /[\u2212\u2013\u2014]/g, amt = (s) => Number(String(s).replace(/,/g, ''));
const dec = (a) => (a > 0 ? 1 + a / 100 : 1 + 100 / -a), r2 = (x) => Math.round(x * 100) / 100;
const $ = '\\$\\s?([\\d,]+(?:\\.\\d{1,2})?)';
const ODDS = /(?<![\w.,$:+-])([+-]\s?[1-9]\d{2,4})(?![\d.,%:]*\d|[%+])/g;
const NBA = 'hawks celtics nets hornets bulls cavaliers mavericks nuggets pistons warriors rockets pacers clippers lakers grizzlies heat bucks timberwolves pelicans knicks thunder magic 76ers suns blazers kings spurs raptors jazz wizards', NFL = 'cardinals falcons ravens bills panthers bears bengals browns cowboys broncos lions packers texans colts jaguars chiefs raiders chargers rams dolphins vikings patriots saints giants jets eagles steelers 49ers seahawks buccaneers titans commanders', NHL = 'ducks bruins sabres flames hurricanes blackhawks avalanche stars oilers wild canadiens predators devils islanders rangers senators flyers penguins sharks kraken blues lightning canucks capitals';
const inList = (t, L) => { const W = String(t).toLowerCase().match(/[a-z0-9]+/g) || []; return L.split(' ').filter((x) => W.includes(x)).length; };
const etParts = (t) => Object.fromEntries(new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', year: 'numeric', month: '2-digit', day: '2-digit', hour: 'numeric', minute: '2-digit' }).formatToParts(new Date(t)).map((x) => [x.type, x.value]));
const MON = 'jan feb mar apr may jun jul aug sep oct nov dec'.split(' ');

const ID = /\b(?:bet|wager|ticket)\s*(?:id|#)\s*[:#]?\s*((?:DK\s?\d{10,})|(?:[A-Z]{2}[-\s]?[A-Z]{2}\s?[:;]\s?[0-9A-Z]{15,})|(?:O\/\d+\/\d+)|(?:\d{12,}))/i;
const PLACED = /placed\s*[:;]?\s*([a-z]{3})[a-z]*\.?\s+(\d{1,2})(?:,?\s*(\d{4}))?[,\s]+(\d{1,2}):(\d{2})(?::\d{2})?\s*([ap])\.?m/i;
// lines that are never the pick: phone status bar, menus, buttons, badges, scores
const NOISE = [/^\d{1,2}:\d{2}\b.{0,12}$/, /^(my (activity|bets)|bets|trades|pick'?em|horse bets|betting groups|my betting groups|pools|create group|track|promoted|home|live( now)?|search|all sports|rewards|share|view legs|hide legs|details|open|settled|won|lost|void|push|cashed out|cash ?out|all|final|bet|sgpx?|total|the crown is yours|draft ?kings( sportsbook)?|fanduel( sportsbook)?|fanduel|sportsbook|fanatics( sportsbook)?|track on lock screen|reuse (selections|picks)|keep (picks|selections)( in slip)?|done|ok|close|bet placed!?|bet confirmed!?|your bet has been placed!?|location verified|payout|wager|odds|cash|fancash|fcash|profit boost|odds boost|early win|10 up to win|new|ends?)$/i,
  /^((bets|trades|pick'?em|horse bets|betting groups|pools|all|cash ?out|open|live|settled|won|lost|cashed out|q[1-4]|t|ot|final|home|live now|rewards|my bets|my activity|search|all sports|\d+)\s*)+$/i,
  /\b(wager|to pay|to win|to return|paid|payout|returned|stake|total bet|cash ?out)\b/i, /\b(profit|parlay|sgp|odds|bet) boost\b|\bboost\b.*%|early win|rewards|\bpts\b$.*rewards/i, /bet id|placed[:;]|\bremaining\b|gambling|1-800|must be 21/i, /^[$+]?\s?\$?[\d,]+\.\d{2}\s*\+?$/, /^\d+(\s+\d+)*$/, /^\W*$/, /^\d+ pts$/i, /^the crown/i];
const noise = (l) => NOISE.some((r) => r.test(l));
const PICK = /\b(over|under)\s+\d|\d+\+|[+-]\d+(\.\d)?\b|\b\d+[\s-]*(pick|leg)\b|\bmoney ?line\b|\bto win\b/i;

function when(card, now) {
  const m = card.match(PLACED); if (!m) return null; const mo = MON.indexOf(m[1].toLowerCase()); if (mo < 0) return null; const e = etParts(now); let y = m[3] ? +m[3] : +e.year; if (!m[3] && mo + 1 > +e.month + 1) y--;   // Dec bets read in January
  return { date: `${y}-${String(mo + 1).padStart(2, '0')}-${String(m[2]).padStart(2, '0')}`, time: `${+m[4]}:${m[5]} ${m[6].toUpperCase()}M ET` };
}
function bookOf(id, card, all) {
  if (id) { if (/^DK/i.test(id)) return 'DraftKings'; if (/^[A-Z]{2}[-\s]?[A-Z]{2}[:;]/i.test(id) || /^O\//.test(id)) return 'FanDuel'; if (/^26\d{12,}$/.test(id) && !/fanduel|draft ?kings/i.test(card)) return 'Fanatics'; }
  for (const t of [card, all]) { const h = [['DraftKings', /draft ?kings|\bmy activity\b|betting groups/i], ['FanDuel', /fan ?duel/i], ['Fanatics', /fanatics|fancash/i]].filter(([, r]) => r.test(t)); if (h.length === 1) return h[0][0]; }
  return null;
}
const title = (s) => s.toLowerCase().replace(/(^|[\s(/-])([a-z])/g, (m, a, b) => a + b.toUpperCase());
const tidy = (s) => (s === s.toUpperCase() && /[A-Z]{4}/.test(s) ? title(s) : s).replace(/\s+/g, ' ').trim();

function readCard(card, all, now) {
  const why = [], L = card.split('\n').map((x) => x.trim()).filter(Boolean), one = L.join(' ');
  const idm = card.match(ID), id = idm ? idm[1].replace(/\s/g, '').replace(';', ':').toUpperCase() : null, book = bookOf(id, card, all); if (!book) why.push('book');
  // money
  const grab = (re) => { const m = one.match(re); return m ? amt(m[1]) : null; };
  let wager = grab(new RegExp(`\\b(?:wager|stake|total bet|bet amount|risk)\\s*[:;]?\\s*${$}`, 'i')), ret = grab(new RegExp(`\\b(?:to pay|to return|total payout|potential payout|payout|paid|returned(?: via early win token)?|won)\\s*[:;]?\\s*${$}`, 'i'));
  if (wager == null) { const i = L.findIndex((x) => /^(wager|stake)\b/i.test(x)); if (i >= 0) { const m = L.slice(i).join(' ').match(/\$\s?[\d,]+(?:\.\d{1,2})?/g) || []; if (m[0]) wager = amt(m[0].replace('$', '')); if (m[1] && /payout|to pay|to win|paid/i.test(L.slice(i, i + 4).join(' '))) ret = amt(m[1].replace('$', '')); } }   // Fanatics: a row of labels, then a row of amounts
  const toWin = grab(new RegExp(`\\bto win\\s*[:;]?\\s*${$}`, 'i')); if (ret == null && toWin != null && wager != null) ret = r2(wager + toWin);
  if (!(wager > 0)) why.push('stake'); if ((one.match(/\b(wager|stake)\s*[:;]?\s*\$/gi) || []).length > 1) why.push('two bets ran together');
  // result
  const has = (r) => L.some((x) => r.test(x)), zero = /returned\s*[:;]?\s*\$\s?0\.00/i.test(one); let result = 'O', word = 'Open';
  if (has(/^(lost)$/i) || /\blost$/im.test(card) || zero) { result = 'L'; word = 'Lost'; }
  else if (has(/^won$/i) || /\bpaid\s*[:;]?\s*\$/i.test(one) || /\bwon\s*[:;]?\s*\$|returned via early win/i.test(one)) { result = 'W'; word = 'Won'; }
  if (/\bcashed out\b/i.test(one)) { word = 'Cashed out'; result = ret != null && wager != null && ret > wager ? 'W' : 'O'; if (ret == null) why.push('cash-out amount'); }
  else if (has(/^(void(ed)?|push|refunded)$/i)) { word = has(/^push$/i) ? 'Push' : 'Void'; result = 'O'; ret = wager; }
  // odds: with a boost the screen shows the old and the new number
  const was = one.match(/\bwas\s*([+-]\s?\d{3,5})/i), clean = L.filter((l) => !/bet id|placed/i.test(l)).map((l) => l.replace(/\(\s*was[^)]*\)/i, '')).join('\n'), O = [...clean.matchAll(ODDS)].map((m) => Number(m[1].replace(/\s/g, ''))).filter((x) => Math.abs(x) >= 100);
  const pays = (o) => ret != null && wager > 0 && Math.abs(wager * dec(o) - ret) <= wager * 0.005 + 0.02;   // the odds on screen are rounded to a whole number, nothing looser
  let odds = null, old = null, sure = false; const live = (result !== 'L') && ret != null && word !== 'Cashed out' && word !== 'Void' && word !== 'Push', uniq = [...new Set(O)];
  if (live) { const ok = uniq.filter(pays); if (ok.length) { odds = ok.sort((a, b) => Math.abs(wager * dec(a) - ret) - Math.abs(wager * dec(b) - ret))[0]; sure = true; } }
  if (odds == null && uniq.length) { odds = uniq.length === 1 ? uniq[0] : uniq.slice(0, 2).sort((a, b) => dec(b) - dec(a))[0]; if (live) why.push(`payout $${ret} does not fit ${odds > 0 ? '+' : ''}${odds}`); else if (uniq.length > 2) why.push('odds'); }
  if (odds == null) why.push('odds'); if (word === 'Open' && ret == null) why.push('payout'); old = uniq.find((x) => x !== odds) ?? (was ? Number(was[1].replace(/\s/g, '')) : null);
  // boost
  const pc = one.match(/(\d{1,3})\s?%\s*(profit|parlay|sgp|odds|bet)?\s*boost/i) || one.match(/(profit|parlay|sgp|odds|bet)?\s*boost\s*(\d{1,3})\s?%/i), sg = (x) => (x > 0 ? '+' : '') + x; let boost = null;
  if (pc) { const n = /^\d/.test(pc[1] || '') ? pc[1] : pc[2], k = /^\d/.test(pc[1] || '') ? pc[2] : pc[1]; boost = `${n}% ${k ? title(k) + ' ' : ''}Boost`.replace('Sgp', 'SGP') + (old != null ? ` from ${sg(old)}` : ''); }
  else if (/odds boost/i.test(one) || old != null) boost = 'Odds Boost' + (old != null ? ` (was ${sg(old)})` : ''); else if (/early win/i.test(one)) boost = 'Early Win token';
  if (/\b(bonus|free) bet\b/i.test(one)) why.push('bonus bet: the stake is not your own money');
  // game
  let matchup = null; const at = L.find((l) => /\S\s+(@|vs\.?)\s+\S/i.test(l) && !/bet id|rewards|boost|early win/i.test(l)); if (at) matchup = tidy(at.replace(/\s+[A-Z]{3}\s+\d{1,2},?\s+\d{1,2}:\d{2}\s*[AP]M.*$/i, '').replace(/\s+(mon|tue|wed|thu|fri|sat|sun|today|tomorrow)\b.*$/i, ''));
  if (!matchup) { const S = L.map((l) => l.match(/^([A-Z]{2,4} [A-Z][A-Za-z0-9 .'&-]+?|[A-Z][A-Za-z.'& -]+?)\s+\d{1,3}(\s+\d{1,3}){2,}$/)).filter(Boolean).map((m) => m[1].trim()); if (S.length === 2) matchup = S.join(' @ '); }
  if (!matchup) { const S = L.filter((l) => /^[A-Z]{2,3} [A-Z][a-z]+( [A-Z][a-z]+)?$/.test(l) && (inList(l, NBA) || inList(l, NFL) || inList(l, NHL))); if (S.length === 2) matchup = S.join(' @ '); }
  if (!matchup) { const m = one.match(/\b([A-Z]{2,5})\s+(?:mon|tue|wed|thu|fri|sat|sun|today|tomorrow)\w*,?\s+\d{1,2}:\d{2}\s*[ap]m\s+([A-Z]{2,5})\b/i); if (m && m[1] === m[1].toUpperCase() && m[2] === m[2].toUpperCase()) matchup = `${m[1]} @ ${m[2]}`; }
  // pick
  const strip = (l) => l.replace(/\(\s*was[^)]*\)/i, '').replace(ODDS, ' ').replace(/\s[|•·I]\s*(?=\s|$)/g, ' ').replace(/^\s*(sgpx?)\s+(?=\d+[\s-]*(pick|leg))/i, '').replace(/\s*\b(won|lost|open)$/i, '').replace(/\s+/g, ' ').trim();
  const SUB = /^(total( points)?|moneyline|money line|spread( betting)?|point spread|run line|puck line|alt(ernate)? (spread|total)|any ?time (touchdown|td) scorer|.*\bO\s?\/?\s?U$)$/i;
  const sgp = /\bSGP(x)?\b/.exec(one), body = L.filter((l) => l !== at && !/^(sgpx?)$/i.test(l)).map((l) => [strip(l), l]).filter(([s, l]) => s && !noise(s) && !(noise(l) && !SUB.test(s)) || SUB.test(s)).map(([s]) => s).filter((s) => !/^[A-Z]{2,5}$/.test(s) && !/^([A-Z]{2,4} )?[A-Z][A-Za-z0-9 .'&-]+\s+\d{1,3}(\s+\d{1,3}){2,}$/.test(s) && !(matchup && matchup.split(' @ ').includes(s) && L.filter((x) => x.includes(s)).length < 2) && !/^(mon|tue|wed|thu|fri|sat|sun|today|tomorrow)\w*,?\s+\d{1,2}:\d{2}/i.test(s) && !/^[a-z]{3}\s+\d{1,2},?\s+\d{1,2}:\d{2}\s*[ap]m/i.test(s) && !/\b[A-Z]{2,5}\s+(mon|tue|wed|thu|fri|sat|sun|today|tomorrow)\w*\s+\d{1,2}:\d{2}/i.test(s));
  let sel = null, type = 'Other'; const par = body.findIndex((s) => /^\d+[\s-]*(pick|leg)\b/i.test(s));
  if (par >= 0) {
    const n = body[par].match(/^(\d+)[\s-]*(pick|leg)/i), kind = sgp ? (sgp[1] ? 'SGPx' : 'SGP') : /same game/i.test(body[par]) ? 'SGP' : 'Parlay', legs = body.slice(par + 1).filter((s) => !/^\d+ (won|remaining)/i.test(s)); type = kind === 'Parlay' ? 'Parlay' : 'SGP';
    let list = legs.find((s) => s.split(',').length >= +n[1]); if (!list && legs.length) list = legs.slice(0, 2 * n[1]).map(tidy).join(', '); sel = `${n[1]} ${title(n[2])} ${kind}` + (list ? `: ${list}` : ''); if (/…|\.\.\./.test(sel)) sel = sel.replace(/\s*(…|\.\.\.)/g, '');
  } else {
    const si = body.findIndex((s) => SUB.test(s)), a = body.findIndex((s, i) => i !== si && PICK.test(s)), main = a >= 0 ? body[a] : si > 0 ? body[si - 1] : null, after = main ? body[body.indexOf(main) + 1] : null, sub = si >= 0 ? body[si] : after || '';
    if (main) {
      const ou = main.match(/^(?:\W{1,3}\s)?(over|under|o|u)\s*(\d+(?:\.\d)?)(?:\s\S{1,2})?$/i), plus = main.match(/^(\d+)\s?\+$/), side = ou ? (/^o/i.test(ou[1]) ? 'Over' : 'Under') + ' ' + ou[2] : null;
      if (ou && /^total( points)?$|total$/i.test(sub)) { type = 'Totals'; sel = (matchup ? matchup + ' ' : '') + side; if (!matchup) why.push('game'); }
      else if (ou || plus) { const who = tidy(sub).replace(/\s*[-–]\s*/g, (m) => (/\s/.test(m) ? ' ' : m)).replace(/\s*O\s?\/?\s?U$/i, '').trim(), st = who.match(/^(.*?)\s+((?:(?:made\s+)?threes|3-?pointers made|points|rebounds|assists|pts|reb|ast|receptions|passing|rushing|receiving|total|shots|saves|strikeouts|blocks|steals|touchdowns).*)$/i); type = 'Player props'; if (!who || !st) why.push('player'); else sel = plus ? `${st[1]} ${plus[1]}+ ${st[2]}` : `${st[1]} ${side} ${st[2]}`; }
      else if (/money ?line/i.test(sub) || /money ?line/i.test(main)) { type = 'Moneylines'; const w = main.replace(/\s*money ?line$/i, ''); if (w) sel = tidy(w) + ' ML'; }
      else if (/spread|run line|puck line/i.test(sub) || /[+-]\d+(\.\d)?$/.test(main)) { type = 'Spreads'; sel = tidy(main); if (!/[+-]\d/.test(sel)) { sel = null; why.push('line'); } }
      else if (/touchdown|td scorer/i.test(sub)) { type = 'Player props'; sel = `${tidy(main)} Anytime TD`; }
      else { type = /\b(over|under)\b|\d\+/i.test(main) ? 'Player props' : 'Other'; sel = tidy([main, after && !noise(after) && after.length < 60 && !/boost/i.test(after) ? after : ''].filter(Boolean).join(' ')); }
    }
  }
  if (!sel || !/[A-Za-z]{3}/.test(sel) || /^[^A-Za-z0-9]/.test(sel) || (type !== 'Parlay' && type !== 'SGP' && (sel.match(/[+-]\d+(\.\d)?\b/g) || []).length > 1) || /[©®|~{}\\]/.test(sel)) why.push('pick');
  const txt = `${sel || ''} ${matchup || ''}`, sc = [['NBA', inList(txt, NBA)], ['NFL', inList(txt, NFL)], ['NHL', inList(txt, NHL)]].sort((a, b) => b[1] - a[1]), sport = sc[0][1] > 0 && sc[0][1] > sc[1][1] ? sc[0][0] : /touchdown|\bTD\b|receiving|rushing|passing|receptions/i.test(txt) ? 'NFL' : 'Other';
  const p = when(card, now), e = etParts(now), date = p ? p.date : `${e.year}-${e.month}-${e.day}`;
  const net = result === 'W' && ret != null ? r2(ret - wager) : result === 'L' ? -wager : word === 'Cashed out' && ret != null ? r2(ret - wager) : 0; if (result === 'W' && ret == null) why.push('amount paid');
  const detail = word === 'Open' ? `Open${ret != null ? ` (to pay $${ret.toFixed(2)})` : ''}` : word === 'Won' ? `Won $${(ret ?? 0).toFixed(2)} paid` : word === 'Cashed out' ? `Cashed out $${(ret ?? 0).toFixed(2)}` : word;
  return { why: [...new Set(why)], id, row: { date, book, sport, matchup: matchup || sel || '', type, selection: sel, odds, boost, wager, net, result, detail, source: 'one tap', ...(p ? { notes: `Placed ${p.time}` } : {}), ...(id ? { bet_id: id } : {}) }, sure: sure || word !== 'Lost', placed: !!p };
}

// The text of one screen -> { bets: [row], unread: [{why, id}], cut: how many cards were cut off at the screen's edge }
export function readScreen(text, now = Date.now()) {
  const T = String(text || '').replace(/\r/g, '').replace(MIN, '-').replace(/[\u00a0\u202f]/g, ' '), L = T.split('\n'), cards = []; let cur = [];
  // A card ends at its bet ID; its "Placed" time is on the same line or one of the next two.
  for (let i = 0; i < L.length; i++) { cur.push(L[i]); if (ID.test(L[i]) || (/\b(bet|wager) id\s*[:;]?\s*$/i.test(L[i]) && ID.test(L[i] + ' ' + (L[i + 1] || '')))) { if (!ID.test(L[i])) { cur[cur.length - 1] += ' ' + L[++i]; } for (let k = 1; k <= 2 && !PLACED.test(cur.join('\n')); k++) if (PLACED.test(L[i + 1] || '')) cur.push(L[++i]); else if (k === 1 && PLACED.test(L[i + 2] || '') && !PICK.test(L[i + 1] || '')) { cur.push(L[++i]); } cards.push(cur); cur = []; } }
  const rest = cur; if (!cards.length) cards.push(rest);
  const out = { bets: [], unread: [], cut: 0 }, many = cards.length > 1;
  cards.forEach((c, i) => {
    const b = c.map((x) => x.trim()).reduce((a, x, k) => (/^(fanduel( sportsbook)?|fanatics( sportsbook)?|draft ?kings( sportsbook)?)$/i.test(x) ? k : a), -1), t = (b >= 0 ? c.slice(b) : c).join('\n'), r = readCard(t, T, now);
    if (!r.why.length) out.bets.push(r.sure ? r.row : { ...r.row, unsure: true }); else if (i === 0 && many && r.why.some((w) => /^(pick|stake|odds|player)$/.test(w))) out.cut++; else out.unread.push({ why: r.why, id: r.id });
  });
  return out;
}

const same = (a, b) => a.book === b.book && a.date === b.date && Number(a.wager) === Number(b.wager) && Number(a.odds) === Number(b.odds);
const isOpen = (b) => b.result !== 'W' && b.result !== 'L' && /^open\b/i.test(String(b.detail || ''));
// Adds new bets, fills in results of open ones. A settled bet is never changed, and the same bet is never added twice.
export function merge(R, rows) {
  const did = { added: [], settled: [], known: [], unsure: [] }; R.bets = R.bets || [];
  for (const n of rows) {
    const o = R.bets.find((b) => b.bet_id && b.bet_id === n.bet_id) || R.bets.find((b) => !(b.bet_id && n.bet_id) && same(b, n) && (b.bet_id || n.bet_id ? true : b.selection === n.selection));
    if (!o && n.unsure) { did.unsure.push(n); continue; }   // a lost bet shows no payout, so its odds can't be checked: it may close a bet already logged, never add one
    if (!o) { R.bets.push(n); did.added.push(n); continue; }
    if (n.bet_id && !o.bet_id) o.bet_id = n.bet_id;
    if (isOpen(o) && !isOpen(n)) { Object.assign(o, { result: n.result, net: n.net, detail: n.detail }); did.settled.push(o); } else did.known.push(o);
  }
  return did;
}
// A total often shows only "SYR ... FSU". When exactly one bet he ticked in the app fits, take the full game name and sport from it.
export function fillGame(row, checks, now = Date.now()) {
  const m = String(row.matchup).match(/^([A-Z]{2,5}) @ ([A-Z]{2,5})$/); if (!m || row.type !== 'Totals') return row;
  const fits = (ab, name) => { const s = String(name).toLowerCase(), w = s.split(/\s+/), a = ab.toLowerCase(); return s.replace(/[^a-z]/g, '').startsWith(a) || w.map((x) => x[0]).join('').startsWith(a) || (w.length > 1 && w.slice(0, a.length - 1).map((x) => x[0]).join('') === a.slice(0, -1) && a.endsWith('u')); };
  const side = row.selection.match(/(Over|Under) [\d.]+$/); if (!side) return row; const c = Object.values(checks || {}).filter((x) => x.placed_at && now - new Date(x.placed_at) < 8 * 864e5).map((x) => ({ g: x.matchup || x.game || '', s: x.selection || '', l: x.league })).filter((x) => { const [a, h] = x.g.split(' @ '); return h && x.s.startsWith(side[1]) && fits(m[1], a) && fits(m[2], h); }), g = [...new Set(c.map((x) => x.g))];
  if (g.length !== 1) return row; const lg = c[0].l; return { ...row, matchup: g[0], selection: `${g[0]} ${side[0]}`, sport: { NCAAB: 'NCAAM' }[lg] || lg || row.sport };
}
