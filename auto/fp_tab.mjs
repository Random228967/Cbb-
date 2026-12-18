// FantasyPros research tab (separate from the betting tabs; never alerts, never bets).
// MODE=scan : FantasyPros NBA daily projections + NBA/NFL news, today's NBA player props (Odds API), compares each projection with the
//             books' line, writes fp_today.json (what the tab shows) and logs the biggest gaps to fp_ledger.json as a TEST.
//             NFL (added Dec 13): FantasyPros only grades analysts on their weekly RANKINGS (the stat projections come from 5 separate
//             sources and can't be filtered by analyst). So: where the 10 most accurate analysts rank a player well above / below
//             where the rest of FantasyPros' default weekly panel ranks him (both groups: rankings updated in the last 6 days),
//             log his main yardage prop that way
//             (QB pass yds, RB rush yds, WR/TE rec yds) as a TEST.
// MODE=grade: grades fp_ledger.json from ESPN box scores.
import fs from 'node:fs';
const env = process.env, EARLY = env.EARLY === '1', MODE = env.MODE || 'scan', FPK = env.FANTASYPROS_API_KEY, OAK = env.ODDS_API_KEY;
const FP = 'https://api.fantasypros.com/public/v2/json', FH = { 'x-api-key': FPK, accept: 'application/json' };
const BOOKS = 'draftkings,fanduel,fanatics,betmgm,williamhill_us,betrivers,espnbet';
const MINE = ['draftkings', 'fanduel', 'fanatics'];
const BNAME = { draftkings: 'DraftKings', fanduel: 'FanDuel', fanatics: 'Fanatics', betmgm: 'BetMGM', williamhill_us: 'Caesars', betrivers: 'BetRivers', espnbet: 'ESPN Bet' };
// market -> [FantasyPros field, ESPN box label, variance factor (stat variance ~ k x mean)]
const MK = { player_points: ['points', 'PTS', 2.2], player_rebounds: ['rebounds', 'REB', 1.3], player_assists: ['assists', 'AST', 1.4], player_threes: ['three_points_made', '3PT', 1.3] };
const LOG_EDGE = 0.10, LOG_GAP = 0.20, LOG_MIN = 20, LOG_PER_DAY = 15, DAY_CAP = Number(env.FP_DAY_CAP || 35), FLOOR = 3000;
// NFL: position -> prop market; market -> [ESPN box group, ESPN label]
const NFL_POS = { QB: 'player_pass_yds', RB: 'player_rush_yds', WR: 'player_reception_yds', TE: 'player_reception_yds' };
const NFL_MKT = { player_pass_yds: ['passing', 'YDS', 'Pass yds'], player_rush_yds: ['rushing', 'YDS', 'Rush yds'], player_reception_yds: ['receiving', 'YDS', 'Rec yds'] };
const NFL_DEPTH = { QB: 24, RB: 36, WR: 48, TE: 18 };   // only players the analysts rank inside this (starters / real roles)
const NFL_TOP = 10, NFL_MOVE = 3, NFL_REL = 0.15, NFL_PER_DAY = 20, NFL_DAY_CAP = Number(env.FP_NFL_DAY_CAP || 15);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const dec = (o) => (o > 0 ? 1 + o / 100 : 1 + 100 / -o), imp = (o) => (o < 0 ? -o / (-o + 100) : 100 / (o + 100));
const median = (a) => { const s = [...a].sort((x, y) => x - y), n = s.length; return n % 2 ? s[(n - 1) / 2] : (s[n / 2 - 1] + s[n / 2]) / 2; };
const Phi = (z) => { const t = 1 / (1 + 0.2316419 * Math.abs(z)), d = 0.3989423 * Math.exp(-z * z / 2); const p = d * t * (0.3193815 + t * (-0.3565638 + t * (1.781478 + t * (-1.821256 + t * 1.330274)))); return z > 0 ? 1 - p : p; };
const pn = (x) => String(x || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z ]/g, '').replace(/\b(jr|sr|ii|iii|iv)\b/g, '').replace(/\s+/g, ' ').trim();
const etDay = (t = new Date()) => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York' }).format(t);
const read = (f, d) => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch (e) { return d; } };
const led = read('fp_ledger.json', { schema: 'fp_test_v1', note: 'TEST ONLY: FantasyPros projection vs the books\' prop line. Never bets.', picks: [], credits: {} });
// Dec 18 fix: network/JSON errors no longer abort the run (credits already spent would go unrecorded). Returns { ok, status, j, rem }.
const safeFetch = async (u) => { try { const r = await fetch(u); const rem = r.headers.get('x-requests-remaining'); let j = null; try { j = await r.json(); } catch (e) { /* not JSON */ } return { ok: r.ok, status: r.status, j, rem: rem == null ? null : Number(rem), last: Number(r.headers.get('x-requests-last') || 0) }; } catch (e) { console.log('fetch failed', u.split('?')[0], String(e).slice(0, 80)); return { ok: false, status: 0, j: null, rem: null, last: 0 }; } };
const getJson = async (u) => { const r = await safeFetch(u); return r.ok ? r.j : null; };
// Dec 18 fix: odds-feed vs ESPN name variants (both sides map to one key) + accent/Jr. stripping via pn
const ALIAS = { 'nic claxton': 'nicolas claxton', 'herb jones': 'herbert jones', 'bub carrington': 'carlton carrington' };
const cn = (x) => { const n = pn(x); return ALIAS[n] || n; };
const fpGet = async (path) => { for (let a = 0; a < 3; a++) { try { const r = await fetch(FP + path, { headers: FH }); if (r.status === 429 || r.status >= 500) { await sleep(4000); continue; } return r.ok ? await r.json() : null; } catch (e) { await sleep(3000); } } return null; };   // Dec 18 fix: retry network errors / 5xx
const probOver = (mu, line, k) => {   // stat > line (half-point) / >= line+1 (whole number; push at line)
  const sd = Math.sqrt(k * Math.max(mu, 0.3) + (0.15 * mu) ** 2);
  return Number.isInteger(line) ? { over: 1 - Phi((line + 0.5 - mu) / sd), under: Phi((line - 0.5 - mu) / sd) } : { over: 1 - Phi((line - mu) / sd), under: Phi((line - mu) / sd) };
};

if (MODE === 'scan') {
  const day = etDay(); led.credits[day] = led.credits[day] || 0;
  const proj = await fpGet(`/nba/${new Date().getFullYear() - (new Date().getMonth() >= 8 ? 0 : 1)}/projections?type=daily`); await sleep(1500);
  const nbaNews = await fpGet('/nba/news?limit=40'); await sleep(1500);
  const nflNews = await fpGet('/nfl/news?limit=30');
  const P = new Map();
  for (const p of (proj && proj.player) || []) P.set(pn(p.name), p);
  // NBA props, games in the next 10 hours
  const rows = []; let left = null; const fetchedNow = new Set(), refreshedNow = new Set();
  const BB_EDGE = Number(env.FP_BB_EDGE || 0.35);   // Dec 16: Bet-button cut raised to 40% edge at your own book (history: 8-2, +4.6u at 40%+ vs 12-6, +3.7u at 10%+)
const isBBrow = (r) => r.line >= 3 && r.mine && r.mine.edge >= BB_EDGE && r.gap >= LOG_GAP && r.minutes >= LOG_MIN && r.n_books >= 4;
  const prior = read('fp_today.json', {}).rows || [], refreshedKeep = new Map();
  for (const r of prior) if (!r.early && isBBrow(r)) { const e = refreshedKeep.get(r.event_id) || { mks: new Set(), old: [] }; e.mks.add(r.mk); refreshedKeep.set(r.event_id, e); }
  // Dec 18 fix: if FantasyPros projections did not load, every game would be paid for, marked done and produce no rows (blank tab all day).
  const PROJ_OK = P.size >= 50, NFL_ONLY = env.FP_NFL_ONLY === '1';   // Dec 18 fix: weekend 9:35 AM run scans NFL only
  if (OAK && !PROJ_OK) console.log(`fp: only ${P.size} projections loaded; skipping NBA props this run (no credits spent)`);
  if (OAK && PROJ_OK && !NFL_ONLY) {
    const evR = await safeFetch(`https://api.the-odds-api.com/v4/sports/basketball_nba/events?apiKey=${OAK}`);   // free
    const ev = evR.j; if (evR.rem != null) left = evR.rem;   // Dec 18 fix: seed the credit floor check before the first paid call
    const games = (Array.isArray(ev) ? ev : []).filter((g) => { const t = new Date(g.commence_time).getTime(); return t > Date.now() + 15 * 60e3 && t < Date.now() + (EARLY ? 18 : Number(env.FP_NBA_HOURS || 14)) * 3600e3; });   // Dec 18: morning run passes 17
    // Dec 14: with the small daily credit cap, fetch each game's props once a day (so later games still get a turn) and keep
    // earlier rows for games already fetched; before this, a run that hit the cap wrote an empty list and the tab went blank.
    led.fp_fetched = led.fp_fetched || {}; for (const d of Object.keys(led.fp_fetched)) if (d < day) delete led.fp_fetched[d];
    const done = (led.fp_fetched[day] ||= []);
    // Dec 16: a 6:50 AM EARLY preview scan looks 18h ahead so tonight's slate shows up in the morning. Its rows are tagged early and are
    // never logged as test picks (stale lines); the regular scans re-fetch each game once within 10h of tip, which replaces them.
    const early = (led.fp_early ||= {}); for (const d of Object.keys(early)) if (d < day) delete early[d];
    const earlyDone = (early[day] ||= []);
    // Dec 16: carried-over bet-button rows were priced once and never re-checked. Re-price them (only their markets, own credit cap) every scan so
    // lines that moved are updated and a prop that is no longer a bet loses its Bet button / PLAY NOW flag.
    const REF_CAP = Number(env.FP_REFRESH_CAP || 24); led.credits_ref = led.credits_ref || {}; led.credits_ref[day] = led.credits_ref[day] || 0; led.fp_refreshed = led.fp_refreshed || {};
    for (const d of Object.keys(led.credits_ref)) if (d < day) delete led.credits_ref[d];
    for (const g of games) {
      const isRef = !EARLY && done.includes(g.id) && refreshedKeep.has(g.id) && Date.now() - (led.fp_refreshed[g.id] || 0) > 20 * 60e3;
      if ((done.includes(g.id) && !isRef) || (EARLY && earlyDone.includes(g.id))) continue;
      if (isRef) { if (led.credits_ref[day] + 3 > REF_CAP || (left != null && left < FLOOR)) { console.log('fp: refresh budget stop'); continue; } }
      else if (led.credits[day] + 4 > DAY_CAP || (left != null && left < FLOOR)) { console.log('fp: props budget stop'); break; }
      const mkWanted = isRef ? [...refreshedKeep.get(g.id).mks] : Object.keys(MK);
      const r = await safeFetch(`https://api.the-odds-api.com/v4/sports/basketball_nba/events/${g.id}/odds?apiKey=${OAK}&bookmakers=${BOOKS}&markets=${mkWanted.join(',')}&oddsFormat=american&includeLinks=true&includeSids=true`);   // links: no extra credits (Dec 15, for the app's Make bet button)
      left = r.rem ?? 0; (isRef ? led.credits_ref : led.credits)[day] += r.last;
      if (!r.ok || !r.j) continue;
      if (EARLY) earlyDone.push(g.id); else if (isRef) { led.fp_refreshed[g.id] = Date.now(); refreshedNow.add(g.id); }
      const j = r.j, rows0 = rows.length;
      for (const [mkey, [field, , k]] of Object.entries(MK)) {
        if (isRef && !mkWanted.includes(mkey)) continue;
        const by = {}, lk = {};   // player -> line -> book -> {Over, Under}; lk = bet-slip link per player|line|book|side (outcome, else market, else book)
        for (const B of j.bookmakers || []) {
          const m = (B.markets || []).find((x) => x.key === mkey); if (!m) continue;
          for (const o of m.outcomes || []) if (o.point != null) {
            ((((by[o.description] ||= {})[o.point]) ||= {})[B.key] ||= {})[o.name] = o.price;
            lk[`${o.description}|${o.point}|${B.key}|${o.name}`] = o.link || m.link || B.link || null;
          }
        }
        for (const [player, lines] of Object.entries(by)) {
          const fp = P.get(pn(player)); if (!fp) continue;
          const mu = Number(fp[field]), mins = Number(fp.minutes);
          if (!Number.isFinite(mu) || !(mins >= 15)) continue;     // projected out or bit part: skip
          const [line, books] = Object.entries(lines).sort((a, b) => Object.keys(b[1]).length - Object.keys(a[1]).length)[0];   // the line most books use
          const L = Number(line), pr = probOver(mu, L, k);
          const full = Object.entries(books).filter(([, x]) => x.Over && x.Under);
          const mkt = full.length ? median(full.map(([, x]) => imp(x.Over) / (imp(x.Over) + imp(x.Under)))) : null;
          for (const side of ['Over', 'Under']) {
            const offers = Object.entries(books).filter(([, x]) => x[side] && x[side] >= -250 && x[side] <= 250).sort((a, b) => b[1][side] - a[1][side]);
            if (!offers.length) continue;
            const [bk, x] = offers[0], mine = offers.find(([b]) => MINE.includes(b));
            const p = side === 'Over' ? pr.over : pr.under, edge = p * dec(x[side]) - 1;
            const gap = (mu - L) / Math.max(L, 0.5) * (side === 'Over' ? 1 : -1);
            rows.push({ sport: 'NBA', game: `${g.away_team} @ ${g.home_team}`, commence_time: g.commence_time, event_id: g.id, player, team: fp.team_id, mk: mkey, stat: field, line: L, side, proj: Number(mu.toFixed(1)), minutes: Number(mins.toFixed(1)),
              gap: Number(gap.toFixed(3)), p_model: Number(p.toFixed(3)), p_market: mkt == null ? null : Number((side === 'Over' ? mkt : 1 - mkt).toFixed(3)),
              best: { book: bk, name: BNAME[bk], price: x[side], link: lk[`${player}|${line}|${bk}|${side}`] || null },
              mine: mine ? { book: mine[0], name: BNAME[mine[0]], price: mine[1][side], edge: Number((p * dec(mine[1][side]) - 1).toFixed(3)), link: lk[`${player}|${line}|${mine[0]}|${side}`] || null } : null,
              edge: Number(edge.toFixed(3)), n_books: Object.keys(books).length, priced_at: new Date().toISOString(), ...(EARLY ? { early: true } : {}) });
          }
        }
      }
      // Dec 18 fix: a regular scan marks the game done only if it produced rows (props not posted yet -> try again next scan)
      if (!EARLY && !isRef && rows.length > rows0) { done.push(g.id); fetchedNow.add(g.id); led.fp_refreshed[g.id] = Date.now(); }
    }
  }
  // Dec 18 fix (#3): injury-news check, shared by the re-price path and the PLAY NOW pick. Full-name word match; negations don't count as good.
  const bad = /\bout\b|ruled out|doubtful|questionable|game-time|will not play|won't play|sidelined|\blimited\b|minutes restriction|\brest(ing)?\b|unavailable|not (be )?available|won't be available|\b(will|to) miss\b/i;
  const good = /off (the )?injury report|\bcleared\b|\bwill play\b|\bavailable\b|\bprobable\b/i;
  const neg = /\b(not|no|never|won't|isn't|wasn't|unlikely|un)\b[\w\s']{0,20}\b(available|cleared|probable|play)\b|\bunavailable\b/i;
  const inj = [...((nbaNews && nbaNews.items) || [])].filter((n) => Date.now() - new Date(String(n.created).replace(' ', 'T') + 'Z') < 36 * 3600e3);
  const flagged = (player) => {
    const re = new RegExp(`\\b${pn(player).replace(/ /g, '\\s+')}\\b`);
    return inj.some((n) => { const t = n.title + ' ' + (n.desc || ''); return re.test(pn(t)) && bad.test(t) && !(good.test(n.title) && !neg.test(n.title)); });
  };
  {   // carry over rows for games fetched earlier today that haven't started
    const fresh = new Set(rows.map((r) => r.event_id)), reMk = new Map();
    for (const e of refreshedNow) reMk.set(e, refreshedKeep.get(e).mks);
    const was = new Map(prior.filter((r) => r.play_now).map((r) => [`${r.player}|${r.mk}|${r.side}|${r.line}`, r]));
    for (const r of rows) { const o = was.get(`${r.player}|${r.mk}|${r.side}|${r.line}`); if (o && refreshedNow.has(r.event_id) && isBBrow(r) && !flagged(r.player)) { r.play_now = true; r.stake = o.stake; r.checked_live = `${new Date().toLocaleTimeString('en-US', { timeZone: 'America/New_York', hour: 'numeric', minute: '2-digit' })} ET: ${BNAME[r.mine.book]} ${r.mine.price > 0 ? '+' : ''}${r.mine.price}`; } }
    for (const r of prior) {
      if (new Date(r.commence_time).getTime() <= Date.now()) continue;
      if (!fresh.has(r.event_id)) { rows.push(r); continue; }
      if (reMk.has(r.event_id) && !reMk.get(r.event_id).has(r.mk)) rows.push(r);   // markets not re-priced this run stay as they were
    }
  }
  rows.sort((a, b) => b.edge - a.edge);
  {   // Dec 17: stamp when a prop first became a bet-button prop (the app shows "Recommended 10:46 AM ET"); kept while it stays one
    const isBtn = (r) => r.line >= 3 && r.mine && r.mine.edge >= 0.35 && r.gap >= LOG_GAP && r.minutes >= LOG_MIN && r.n_books >= 4;
    const pk = new Map(prior.map((r) => [`${r.event_id}|${r.player}|${r.mk}|${r.side}|${r.line}`, r]));
    for (const r of rows) {
      if (!isBtn(r)) { delete r.rec_at; continue; }
      const o = pk.get(`${r.event_id}|${r.player}|${r.mk}|${r.side}|${r.line}`);
      r.rec_at = (o && o.rec_at) || (o && isBtn(o) && o.priced_at) || r.priced_at || new Date().toISOString();
    }
  }
  // ---- NFL: most accurate analysts vs the props (games in the next 9 hours) ----
  const nflRows = []; let nflInfo = null;
  led.credits_nfl = led.credits_nfl || {}; led.credits_nfl[day] = led.credits_nfl[day] || 0;
  const nflR = OAK ? await safeFetch(`https://api.the-odds-api.com/v4/sports/americanfootball_nfl/events?apiKey=${OAK}`) : { j: [] };   // Dec 18 fix: safe + seeds left
  const nflEv = nflR.j; if (nflR.rem != null) left = nflR.rem;
  const nflGames = (Array.isArray(nflEv) ? nflEv : []).filter((g) => { const t = new Date(g.commence_time).getTime(); return t > Date.now() + 15 * 60e3 && t < Date.now() + Number(env.FP_NFL_HOURS || 9) * 3600e3; });   // Dec 18: morning run passes 16
  if (nflGames.length) {
    const yr = new Date().getFullYear() - (new Date().getMonth() >= 6 ? 0 : 1);
    await sleep(2000); const ex = await fpGet(`/nfl/${yr}/rankings/experts?type=weekly`);
    const acc = (e) => (e.accuracy_weekly && e.accuracy_weekly.ALL) || (e.accuracy_weekly_last_season && e.accuracy_weekly_last_season.ALL) || null;
    const top = ((ex && ex.experts) || []).filter(acc).sort((a, b) => acc(a) - acc(b)).slice(0, NFL_TOP);
    const week = ex && ex.week;
    const fresh = (e, pos) => { const t = (e.positions || {})[pos]; return !!t && Date.now() - Date.parse(String(t).replace(' ', 'T') + 'Z') < 6 * 86400e3; };
    const topIds = new Set(top.map((e) => e.expert_id));
    let restN = 0;
    if (top.length && week) {
      const R = new Map();   // player -> ranks
      for (const pos of Object.keys(NFL_POS)) {
        const tp = top.filter((e) => fresh(e, pos)), rs = ((ex && ex.experts) || []).filter((e) => !topIds.has(e.expert_id) && e.default && e.default[pos] && fresh(e, pos));
        console.log(`NFL ${pos}: ${tp.length} top analysts updated, ${rs.length} others on the default panel`);
        if (tp.length < 5 || rs.length < 5) continue;
        restN = Math.max(restN, rs.length);
        await sleep(2000); const a = await fpGet(`/nfl/${yr}/consensus-rankings?position=${pos}&type=weekly&scoring=PPR&week=${week}&filters=${rs.map((e) => e.expert_id).join(':')}`);
        await sleep(2000); const t = await fpGet(`/nfl/${yr}/consensus-rankings?position=${pos}&type=weekly&scoring=PPR&week=${week}&filters=${tp.map((e) => e.expert_id).join(':')}`);
        const T = new Map(((t && t.players) || []).map((p) => [p.player_id, p]));
        for (const p of (a && a.players) || []) {
          const q = T.get(p.player_id); if (!q) continue;
          R.set(pn(p.player_name), { pos, team: p.player_team_id, rank_all: Number(p.rank_ecr), rank_top: Number(q.rank_ecr), n_all: a.total_experts, n_top: t.total_experts });
        }
      }
      nflInfo = { week: Number(week), rest: restN, analysts: top.map((e) => ({ name: e.name, source: e.source, rank: acc(e) })), ranked: R.size };
      for (const g of nflGames) {
        if (led.credits_nfl[day] + 3 > NFL_DAY_CAP || (left != null && left < FLOOR)) { console.log('fp: NFL props budget stop'); break; }
        const r = await safeFetch(`https://api.the-odds-api.com/v4/sports/americanfootball_nfl/events/${g.id}/odds?apiKey=${OAK}&bookmakers=${BOOKS}&markets=${Object.keys(NFL_MKT).join(',')}&oddsFormat=american`);
        left = r.rem ?? 0; led.credits_nfl[day] += r.last;   // Dec 18 fix: safeFetch
        if (!r.ok || !r.j) continue;
        const j = r.j;
        for (const mkey of Object.keys(NFL_MKT)) {
          const by = {};
          for (const B of j.bookmakers || []) {
            const m = (B.markets || []).find((x) => x.key === mkey); if (!m) continue;
            for (const o of m.outcomes || []) if (o.point != null) ((((by[o.description] ||= {})[o.point]) ||= {})[B.key] ||= {})[o.name] = o.price;
          }
          for (const [player, lines] of Object.entries(by)) {
            const k = R.get(pn(player)); if (!k || NFL_POS[k.pos] !== mkey || !(k.n_all >= 5) || !(k.n_top >= 5)) continue;   // each player's main yardage prop only
            const move = k.rank_all - k.rank_top; if (!move) continue;
            const side = move > 0 ? 'Over' : 'Under';
            const [line, books] = Object.entries(lines).sort((a, b) => Object.keys(b[1]).length - Object.keys(a[1]).length)[0];
            const full = Object.entries(books).filter(([, x]) => x.Over && x.Under);
            const mkt = full.length ? median(full.map(([, x]) => imp(x.Over) / (imp(x.Over) + imp(x.Under)))) : null;
            const offers = Object.entries(books).filter(([, x]) => x[side] && x[side] >= -250 && x[side] <= 250).sort((a, b) => b[1][side] - a[1][side]);
            if (!offers.length) continue;
            const [bk, x] = offers[0], mine = offers.find(([b]) => MINE.includes(b));
            nflRows.push({ sport: 'NFL', game: `${g.away_team} @ ${g.home_team}`, commence_time: g.commence_time, event_id: g.id, player, team: k.team, pos: k.pos,
              mk: mkey, line: Number(line), side, rank_all: k.rank_all, rank_top: k.rank_top, n_all: k.n_all, n_top: k.n_top, move: Math.abs(move), rel: Number((Math.abs(move) / k.rank_all).toFixed(3)),
              in_depth: Math.min(k.rank_all, k.rank_top) <= NFL_DEPTH[k.pos],
              p_market: mkt == null ? null : Number((side === 'Over' ? mkt : 1 - mkt).toFixed(3)),
              best: { book: bk, name: BNAME[bk], price: x[side] }, mine: mine ? { book: mine[0], name: BNAME[mine[0]], price: mine[1][side] } : null, n_books: Object.keys(books).length });
          }
        }
      }
    }
  }
  nflRows.sort((a, b) => (b.in_depth - a.in_depth) || (b.rel - a.rel));
  {   // log the biggest disagreements between the 10 most accurate analysts and everyone
    const have = new Set(led.picks.map((p) => p.pick_id));
    let n = led.picks.filter((p) => p.pick_id.startsWith(`fpn_${day}_`)).length;
    for (const r of nflRows) {
      if (n >= NFL_PER_DAY) break;
      if (!r.in_depth || r.move < NFL_MOVE || r.rel < NFL_REL || r.n_books < 3) continue;
      const id = `fpn_${day}_${pn(r.player).replace(/ /g, '_')}_${r.mk}_${r.side}`;
      if (have.has(id)) continue; have.add(id);
      led.picks.push({ pick_id: id, ...r, logged_at: new Date().toISOString(), status: 'OPEN', pnl: 0 }); n++;
    }
  }
  // log the strongest gaps as a test (once per player/stat/side/day)
  const have = new Set(led.picks.map((p) => p.pick_id));
  let today = led.picks.filter((p) => p.pick_id.startsWith(`fp_${day}_`)).length;
  for (const r of [...rows].sort((a, b) => b.gap - a.gap)) {
    if (today >= LOG_PER_DAY) break;
    if (r.early) continue;   // preview-scan rows are not logged
    if (r.edge < LOG_EDGE || r.gap < LOG_GAP || r.minutes < LOG_MIN || r.n_books < 4) continue;
    const id = `fp_${day}_${pn(r.player).replace(/ /g, '_')}_${r.mk}_${r.side}`;
    if (have.has(id)) continue; have.add(id);
    led.picks.push({ pick_id: id, ...r, logged_at: new Date().toISOString(), status: 'OPEN', pnl: 0 }); today++;
  }
  const injury = (n) => /injur|out |ruled out|questionable|doubtful|sidelined|day-to-day|will not play|won't play|status/i.test(n.title + ' ' + (n.desc || '')) || (n.categories || []).some((c) => /injur/i.test(c));
  const news = (src, sport) => ((src && src.items) || []).map((n) => ({ sport, created: n.created, team: n.team_id, title: n.title, desc: n.desc, impact: n.impact, injury: injury(n), link: n.link }));
  // Dec 16: after each scan, check the freshly fetched games against FantasyPros injury news and, if any bet-button props are clean,
  // flag the top 4 as PLAY NOW (yellow in the app) and send one discreet push. Alerts 6:58 AM - 11:45 PM ET. Never bets.
  try {
    const NOTIFY = read('auto/notify.json', {}), NTFY = env.NTFY_TOPIC || NOTIFY.ntfy_topic;
    const etMin = (() => { const d = new Date(new Date().toLocaleString('en-US', { timeZone: 'America/New_York' })); return d.getHours() * 60 + d.getMinutes(); })();
    led.fp_alerted = led.fp_alerted || {}; for (const d of Object.keys(led.fp_alerted)) if (d < day) delete led.fp_alerted[d];
    const sent = (led.fp_alerted[day] ||= []);
    const cand = rows.filter((r) => fetchedNow.has(r.event_id) && !r.early && r.line >= 3 && r.mine && r.mine.edge >= BB_EDGE && r.gap >= LOG_GAP && r.minutes >= LOG_MIN && r.n_books >= 4 && !flagged(r.player) && !sent.includes(`${r.player}|${r.mk}|${r.side}`) && new Date(r.commence_time) - Date.now() > 20 * 60e3).sort((a, b) => b.gap - a.gap);
    const placedSide = {}; for (const [k, c] of Object.entries(read('bet_checks.json', {}).checks || {})) if (k.startsWith('fp|') && c.placed_at) { const q = k.slice(3).split('|'); placedSide[`${q[0]}|${q[1]}|${q[4]}`] = q[2]; }   // never suggest the other side of a bet you already made
    for (let i = cand.length - 1; i >= 0; i--) { const ps = placedSide[`${cand[i].event_id}|${cand[i].player}|${cand[i].mk}`]; if (ps && ps !== cand[i].side) cand.splice(i, 1); }
    const take = []; const perGame = {};
    for (const r of cand) { if (take.length >= 4) break; if ((perGame[r.event_id] || 0) >= 2) continue; perGame[r.event_id] = (perGame[r.event_id] || 0) + 1; take.push(r); }
    const hm = new Date().toLocaleTimeString('en-US', { timeZone: 'America/New_York', hour: 'numeric', minute: '2-digit' });
    take.forEach((r, i) => { r.play_now = true; r.stake = i === 3 ? '$10' : '$20'; r.checked_live = `${hm} ET: ${BNAME[r.mine.book]} ${r.mine.price > 0 ? '+' : ''}${r.mine.price}`; sent.push(`${r.player}|${r.mk}|${r.side}`); });
    if (take.length && NTFY && NOTIFY.alerts !== 'paused' && etMin >= 418 && etMin < 1425)
      await fetch(`https://ntfy.sh/${NTFY}`, { method: 'POST', body: `Props checked against injury news. ${take.length} ready. Tap to see.`, headers: { Title: NOTIFY.title || 'Message', Priority: 'default', Click: NOTIFY.app_url || 'https://random228967.github.io/Cbb-/' } });
    console.log(`fp play-now: ${take.length} flagged from ${cand.length} candidates (${fetchedNow.size} games fetched this run)`);
  } catch (e) { console.log('fp play-now error', String(e).slice(0, 120)); }
  const out = { generated_at: new Date().toISOString(), proj_updated: proj && proj.last_updated_ts ? new Date(proj.last_updated_ts * 1000).toISOString() : null, proj_count: proj ? proj.count : 0,
    rows: rows.slice(0, 60), rows_total: rows.length, nfl: nflInfo || read('fp_today.json', {}).nfl || null, nfl_rows: nflRows.slice(0, 80), news: [...news(nbaNews, 'NBA'), ...news(nflNews, 'NFL')].sort((a, b) => String(b.created).localeCompare(String(a.created))).slice(0, 60) };
  fs.writeFileSync('fp_today.json', JSON.stringify(out));
  console.log(`fp scan: ${P.size} projections, ${rows.length} prop comparisons, NFL ${nflGames.length} games / ${nflRows.length} ranked players with props (week ${nflInfo && nflInfo.week}, ranked ${nflInfo && nflInfo.ranked}), ${led.picks.filter((p) => p.status === 'OPEN').length} open test picks, credits today ${led.credits[day]}+${led.credits_nfl[day]}, left ${left}`);
}

// Dec 14: props the user ticked "I made this bet" in the app (bet_checks.json, key 'fp|event|player|side|line|mk', with the card's row).
// A matching test pick gets user_placed; otherwise the row is added as user_only so it's graded too (kept out of the test records).
{
  const checks = read('bet_checks.json', { checks: {} }).checks || {};
  const key = (x) => [x.event_id, x.player, x.side, x.line, x.mk].join('|');
  for (const [k, c] of Object.entries(checks)) {
    if (!k.startsWith('fp|') || !c.row) continue;
    let p = led.picks.find((x) => key(x) === k.slice(3));
    if (!p && c.placed_at) {
      const r = c.row;
      p = { ...r, pick_id: `fpu_${String(r.commence_time).slice(0, 10)}_${String(r.player).toLowerCase().replace(/[^a-z]+/g, '_')}_${r.mk}_${r.side}_${r.line}`, user_only: true, logged_at: c.placed_at, status: 'OPEN', pnl: 0 };
      if (!p.best && p.mine) p.best = p.mine;
      led.picks.push(p);
    }
    if (p) { p.user_placed = !!c.placed_at; p.user_placed_at = c.placed_at || null; }
    if (p && c.placed_at && c.row.mine && c.row.mine.price != null) { p.mine = { ...(p.mine || {}), ...c.row.mine }; if (c.stake_usd) p.stake_usd = c.stake_usd; }   // Dec 17: your real book + price (and $ stake) are what get graded
  }
}
if (MODE === 'grade') {
  // Dec 16: NBA picks are graded as soon as ESPN marks the game final (it was 3.5 h after tip); NFL keeps 3.5 h
  const open = led.picks.filter((p) => p.status === 'OPEN' && new Date(p.commence_time).getTime() < Date.now() - (p.sport === 'NFL' ? 3.5 : 2.25) * 3600e3);
  const isNfl = (p) => p.sport === 'NFL';
  const days = [...new Set(open.filter((p) => !isNfl(p)).map((p) => etDay(new Date(p.commence_time)).replace(/-/g, '')))];
  const nflDays = [...new Set(open.filter(isNfl).map((p) => etDay(new Date(p.commence_time)).replace(/-/g, '')))];
  const stats = {}, ini = {};
  for (const d of days) {
    const sb = await getJson(`https://site.api.espn.com/apis/site/v2/sports/basketball/nba/scoreboard?dates=${d}`) || {};   // Dec 18 fix: safe
    for (const e of sb.events || []) {
      if (!e.competitions?.[0]?.status?.type?.completed) continue;
      const s = await getJson(`https://site.api.espn.com/apis/site/v2/sports/basketball/nba/summary?event=${e.id}`) || {};
      for (const team of s.boxscore?.players || []) for (const grp of team.statistics || []) {
        const lab = grp.labels || [];
        for (const a of grp.athletes || []) {
          if (!a.stats || !a.stats.length) continue;
          const v = (k) => { const i = lab.indexOf(k); return i < 0 ? null : a.stats[i]; };
          const nm = cn(a.athlete?.displayName), w = nm.split(' ');
          (ini[`${d}|${w[0][0]}|${w[w.length - 1]}`] ||= []).push(nm);   // Dec 18 fix: first-initial + last-name fallback index
          stats[`${d}|${nm}`] = { PTS: Number(v('PTS')), REB: Number(v('REB')), AST: Number(v('AST')), '3PT': v('3PT') ? Number(String(v('3PT')).split('-')[0]) : null };
        }
      }
    }
  }
  const nfl = {};   // day|player -> { passing:{YDS}, rushing:{YDS}, receiving:{REC,YDS} }  (player in the box but not in a group = 0)
  for (const d of nflDays) {
    const sb = await getJson(`https://site.api.espn.com/apis/site/v2/sports/football/nfl/scoreboard?dates=${d}`) || {};   // Dec 18 fix: safe
    for (const e of sb.events || []) {
      if (!e.competitions?.[0]?.status?.type?.completed) continue;
      const s = await getJson(`https://site.api.espn.com/apis/site/v2/sports/football/nfl/summary?event=${e.id}`) || {};
      for (const team of s.boxscore?.players || []) for (const grp of team.statistics || []) {
        const lab = grp.labels || [];
        for (const a of grp.athletes || []) {
          const k = `${d}|${cn(a.athlete?.displayName)}`, o = (nfl[k] ||= {});
          const row = {}; lab.forEach((l, i) => { row[l] = Number(String(a.stats?.[i] ?? '').replace(/,/g, '')); });
          o[grp.name] = row;
        }
      }
    }
  }
  let graded = 0;
  // Dec 18 fix: never auto-VOID a bet you placed (name mismatch / zero-catch WR would void real money): REVIEW + note instead
  const noResult = (p, why) => { if (Date.now() - new Date(p.commence_time) <= 48 * 3600e3) return; if (p.user_placed || p.user_only) { p.status = 'REVIEW'; p.note = `${why}; your bet, check the result by hand`; } else { p.status = 'VOID'; p.note = why; } };
  for (const p of open.filter(isNfl)) {
    const st = nfl[`${etDay(new Date(p.commence_time)).replace(/-/g, '')}|${cn(p.player)}`];
    if (!st) { noResult(p, 'not in the box score (did not play, or no catches/carries?)'); continue; }
    const [grp, lab] = NFL_MKT[p.mk], val = st[grp] ? st[grp][lab] : 0;
    if (!Number.isFinite(val)) continue;
    const m = p.side === 'Over' ? val - p.line : p.line - val, price = p.mine ? p.mine.price : p.best.price;
    p.result_stat = val; p.status = m > 0 ? 'WIN' : m < 0 ? 'LOSS' : 'PUSH'; p.pnl = p.status === 'WIN' ? Number((dec(price) - 1).toFixed(4)) : p.status === 'LOSS' ? -1 : 0; graded++;
  }
  for (const p of open.filter((x) => !isNfl(x))) {
    const d8 = etDay(new Date(p.commence_time)).replace(/-/g, ''), nm = cn(p.player), w = nm.split(' '), alt = ini[`${d8}|${(w[0] || ' ')[0]}|${w[w.length - 1]}`];
    const st = stats[`${d8}|${nm}`] || (alt && alt.length === 1 ? stats[`${d8}|${alt[0]}`] : null), val = st ? st[MK[p.mk][1]] : null;   // Dec 18 fix: unique initial+last fallback
    if (val == null || !Number.isFinite(val)) { noResult(p, 'no box score (did not play?)'); continue; }
    const m = p.side === 'Over' ? val - p.line : p.line - val, price = p.mine ? p.mine.price : p.best.price;
    p.result_stat = val; p.status = m > 0 ? 'WIN' : m < 0 ? 'LOSS' : 'PUSH'; p.pnl = p.status === 'WIN' ? Number((dec(price) - 1).toFixed(4)) : p.status === 'LOSS' ? -1 : 0; graded++;
  }
  console.log(`fp grade: ${graded} graded of ${open.length} due`);
}
led.last_run = new Date().toISOString();
// Dec 13: tag every NBA projection pick with how far the projection sits from the line (%) and the line size, so the
// test can answer whether bigger gaps win more often, separately for small lines (0.5-2.5, mostly threes) and big ones (3.5+).
for (const p of led.picks) {
  if (!p.pick_id.startsWith('fp_') || p.proj == null || !p.line) continue;
  const g = (p.proj - p.line) / p.line; p.gap_pct = Number((p.side === 'Over' ? g : -g).toFixed(3));
  p.line_size = p.line >= 3 ? 'big' : 'small';
}
fs.writeFileSync('fp_ledger.json', JSON.stringify(led));
