// ONE-TAP BONUS READER (user request, Jan 1 2027). Turns the text of a sportsbook promos page into a list of his boosts. Same Shortcut as the bet logger.
// It only reads the text he sends. It never logs in, never claims a promo and never places a bet. Anything it can't see is left empty, never guessed.
const BOOKS = [['DraftKings', /draft ?kings|\bcrowns\b|\bdk\b/i], ['FanDuel', /fan ?duel/i], ['Fanatics', /fanatics|fan ?cash/i], ['BetRivers', /bet ?rivers|\biRush\b/i]];
const HEAD = /(\d{1,3}) ?% .{0,40}\bboost|\bboost\b.{0,20}?(\d{1,3}) ?%|\bno[- ]?sweat\b|\bbonus bets?\b|\bbet reset\b|\bprofit boost\b|\bsecond chance\b/i;
const BETTY = /\b(bet|wager) id\b|\bto (pay|win)\b|\bpayout\b|\bcash(ed)? out\b|\bplaced[: ]/i;   // words of a bet, not of an offer
const LG = [['NCAAW', /women'?s (college|ncaa)|\bncaaw\b|\bwcbb\b/i], ['NCAAB', /college (basketball|hoops)|\bncaa[bm]\b|\bcbb\b/i], ['NCAAF', /college football|\bncaaf\b|\bcfb\b/i], ['NBA', /\bnba\b/i], ['NFL', /\bnfl\b/i], ['NHL', /\bnhl\b/i], ['SOCCER', /\bsoccer\b|premier league|\bepl\b/i], ['UFC', /\bufc\b|\bmma\b/i], ['TENNIS', /\btennis\b/i], ['GOLF', /\bgolf\b|\bpga\b/i]];
const tidy = (s) => s.replace(/\s+/g, ' ').trim();

function offer(lines, book) {
  const head = tidy(lines[0]), t = tidy(lines.join(' ')), m = t.match(/(\d{1,3}) ?% .{0,40}?\bboost/i) || t.match(/\bboost\b.{0,20}?(\d{1,3}) ?%/i), pct = m && +m[1] >= 5 && +m[1] <= 100 ? +m[1] : null;
  const kind = /no[- ]?sweat|bet reset|second chance/i.test(head) ? 'nosweat' : /boost/i.test(head) ? 'boost' : 'bonus', lgs = LG.filter(([, r]) => r.test(t)).map(([k]) => k);
  const sgp = /same[- ]game|\bsgpx?\b/i.test(t), leg = t.match(/(\d{1,2})\s?\+?[- ]?(?:or more )?legs?\b/i), type = sgp ? 'sgp' : /parlay/i.test(t) || leg ? 'parlay' : /\bstraight|\bsingles?\b/i.test(t) ? 'single' : null;
  const odds = t.match(/(?:min(?:imum)?\.?|odds(?: of)?)[^+\-\d$]{0,25}([+-]\d{3,4})\b/i) || t.match(/([+-]\d{3,4}) (?:odds )?or (?:longer|greater|better|higher)/i), max = t.match(/max(?:imum)?\.? ?(?:bet|wager|stake)?[^$\d]{0,15}\$ ?(\d{1,4})/i) || t.match(/up to \$ ?(\d{1,4})/i), ends = t.match(/\b(?:expires?|ends?|valid (?:until|through)|use by)\b[^.|•]{2,40}/i);
  return { book, kind, pct, lg: lgs.length === 1 ? lgs[0] : null, type, legs: leg ? +leg[1] : null, props: /player prop|\bprops\b/i.test(t), live: /\blive\b|in[- ]?game only/i.test(t), min_odds: odds ? +odds[1] : null, max: max ? +max[1] : null, ends: ends ? tidy(ends[0]) : null, title: head.slice(0, 90), text: t.slice(0, 300) };
}
// -> null when the screen is not a promos page, else { book, offers }
export function readPromos(text) {
  const L = String(text || '').replace(/\r/g, '').replace(/[\u2212\u2013\u2014]/g, '-').replace(/[\u00a0\u202f]/g, ' ').split('\n').map(tidy).filter(Boolean), all = L.join('\n');
  if (!HEAD.test(all) || BETTY.test(all)) return null;
  const hit = BOOKS.filter(([, r]) => r.test(all)), book = hit.length === 1 ? hit[0][0] : null, at = L.map((l, i) => (HEAD.test(l) ? i : -1)).filter((i) => i >= 0), heads = [];
  for (const i of at) { const p = heads[heads.length - 1]; if (p != null && i - p <= 3 && (!/\d ?%|no[- ]?sweat|bonus bet/i.test(L[i]) || /\b(get|back|receive|paid|refund|if)\b/i.test(L[i]))) continue; heads.push(i); }   // "Profit boost" in the small print belongs to the offer above it
  const sport = (i) => i > 0 && !heads.includes(i - 1) && L[i - 1].length <= 24 && LG.some(([, r]) => r.test(L[i - 1])), from = heads.map((i) => (sport(i) ? i - 1 : i));   // a line with only the sport, right above an offer, belongs to that offer
  const offers = heads.map((i, k) => offer([L[i], ...(from[k] < i ? [L[i - 1]] : []), ...L.slice(i + 1, Math.min(from[k + 1] ?? L.length, i + 10))], book));
  return offers.length ? { book, offers } : null;
}
const id = (o) => [o.book, o.kind, o.pct, o.lg, o.type, o.max, o.title.toLowerCase().replace(/[^a-z0-9%]/g, '')].join('|');
// Adds today's offers. The same offer read twice is kept once; yesterday's are dropped.
export function mergePromos(P, S, day, at) {
  const keep = P.day === day ? P.offers || [] : [], seen = new Map(keep.map((o) => [id(o), o])); let added = 0;
  for (const o of S.offers) { if (!seen.has(id(o))) added++; seen.set(id(o), { ...o, at }); }
  return { P: { ...P, day, updated_at: at, offers: [...seen.values()].slice(0, 40) }, added };
}
