// Dec 16: bet-slip links (Odds API includeLinks) for the Bonuses tab legs + candidate favorite-game legs for a higher-win-rate SGP(x).
const KEY = process.env.ODDS_API_KEY, imp = (o) => (o < 0 ? -o / (-o + 100) : 100 / (o + 100)), med = (a) => { const s = [...a].sort((x, y) => x - y), n = s.length; return n % 2 ? s[(n - 1) / 2] : (s[n / 2 - 1] + s[n / 2]) / 2; };
const FIXED = [
  ['basketball_nba', '16f867fb', 'Cleveland Cavaliers @ Orlando Magic', 'f1c980f8', 'player_points', 'Evan Mobley', 'Over', 14.5],
  ['basketball_nba', '', 'WAS@BOS', '049474ab', 'h2h', '', 'Boston Celtics', null], ['basketball_nba', '', 'WAS@BOS', '049474ab', 'player_rebounds', 'Mitchell Robinson', 'Over', 7.5], ['basketball_nba', '', 'WAS@BOS', '049474ab', 'player_assists', 'Kyshawn George', 'Under', 3.5],
  ['basketball_nba', '', 'PHX@DET', '2d355730', 'player_rebounds', 'Jalen Duren', 'Over', 7.5], ['basketball_nba', '', 'PHX@DET', '2d355730', 'player_rebounds', 'Miles Bridges', 'Over', 6.5], ['basketball_nba', '', 'PHX@DET', '2d355730', 'player_rebounds', 'Oso Ighodaro', 'Over', 4.5],
  ['icehockey_nhl', '', 'VAN@ANA', 'a49a0cb4', 'player_points', 'Cutter Gauthier', 'Under', 1.5], ['icehockey_nhl', '', 'VAN@ANA', 'a49a0cb4', 'player_shots_on_goal', 'Leo Carlsson', 'Under', 2.5], ['icehockey_nhl', '', 'VAN@ANA', 'a49a0cb4', 'player_shots_on_goal', 'Jackson LaCombe', 'Under', 1.5]];
const GAMES = { basketball_nba: { '049474ab': 'player_rebounds,player_assists,h2h', 'f1c980f8': 'player_points', '2d355730': 'player_rebounds', '17d31bfb': 'player_points,player_rebounds,player_assists,player_threes,h2h,totals', '7e166451': 'player_points,player_rebounds,player_assists,player_threes,h2h,totals' }, icehockey_nhl: { 'a49a0cb4': 'player_points,player_shots_on_goal' } };
let left = '';
for (const [sk, gs] of Object.entries(GAMES)) {
  const ev = await (await fetch(`https://api.the-odds-api.com/v4/sports/${sk}/events?apiKey=${KEY}`)).json();
  for (const [pre, mk] of Object.entries(gs)) {
    const g = ev.find((e) => e.id.startsWith(pre)); if (!g) continue;
    const r = await fetch(`https://api.the-odds-api.com/v4/sports/${sk}/events/${g.id}/odds?apiKey=${KEY}&regions=us,us2&bookmakers=draftkings,fanduel,betmgm,williamhill_us,betrivers,fanatics&markets=${mk}&oddsFormat=american&includeLinks=true&includeSids=true`); left = r.headers.get('x-requests-remaining'); const j = await r.json();
    const by = {}; let dkLink = {};
    for (const B of j.bookmakers || []) for (const m of B.markets || []) for (const o of m.outcomes || []) { const k = `${m.key}|${o.description || ''}|${o.point ?? ''}`; ((by[k] ||= {})[o.name] ||= {})[B.key] = o.price; if (B.key === 'draftkings') dkLink[`${k}|${o.name}`] = o.link || m.link || B.link || ''; }
    for (const [k, sides] of Object.entries(by)) for (const nm of Object.keys(sides)) {
      const dk = sides[nm].draftkings; if (!dk) continue; const [mkey, desc, pt] = k.split('|');
      const fx = FIXED.find((f) => g.id.startsWith(f[3]) && f[4] === mkey && f[5] === desc && f[6] === nm && (f[7] == null || String(f[7]) === pt));
      const others = Object.keys(sides[nm]).filter((b) => b !== 'draftkings' && Object.keys(sides).every((n2) => sides[n2][b])); let p = null;
      if (others.length >= 2) p = med(others.map((b) => { const a = imp(sides[nm][b]), c = Object.keys(sides).filter((n2) => n2 !== nm).map((n2) => imp(sides[n2][b])).reduce((x, y) => x + y, 0); return a / (a + c); }));
      if (fx) console.log(`BL FIXED ${fx[2]} | ${mkey} | ${desc} ${nm} ${pt} | DK ${dk} | link ${dkLink[`${k}|${nm}`]}`);
      else if (dk >= -330 && dk <= -140 && p != null && p >= 0.62) console.log(`BL CAND ${g.away_team} @ ${g.home_team} | ${mkey} | ${desc} ${nm} ${pt} | DK ${dk} | mkt ${(p * 100).toFixed(0)}% | books ${others.length} | link ${dkLink[`${k}|${nm}`]}`);
    }
  }
}
console.log('BL credits left', left);
