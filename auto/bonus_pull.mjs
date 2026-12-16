// One-off (Dec 16, user-requested): DraftKings legs for today's boosts vs other books' no-vig fair price. ~25 credits.
import fs from 'node:fs';
const KEY = process.env.ODDS_API_KEY, imp = (o) => (o < 0 ? -o / (-o + 100) : 100 / (o + 100)), med = (a) => { const s = [...a].sort((x, y) => x - y), n = s.length; return n % 2 ? s[(n - 1) / 2] : (s[n / 2 - 1] + s[n / 2]) / 2; };
const BOOKS = 'draftkings,fanduel,fanatics,betmgm,williamhill_us,betrivers,espnbet,hardrockbet,bovada';
const fpRows = (() => { try { return JSON.parse(fs.readFileSync('fp_today.json', 'utf8')).rows || []; } catch (e) { return []; } })();
const pn = (s) => String(s).toLowerCase().replace(/[^a-z ]/g, '').trim();
const SPORTS = [['basketball_nba', ['Washington Wizards', 'Cleveland Cavaliers', 'Phoenix Suns'], 'player_points,player_rebounds,player_assists,player_threes,h2h,spreads,totals'], ['icehockey_nhl', null, 'player_shots_on_goal,player_points,h2h,spreads,totals']];
let left = '';
for (const [sk, only, mk] of SPORTS) {
  const ev = await (await fetch(`https://api.the-odds-api.com/v4/sports/${sk}/events?apiKey=${KEY}`)).json();
  const games = ev.filter((g) => { const t = new Date(g.commence_time).getTime(); return t > Date.now() + 20 * 60e3 && t < Date.now() + 9 * 3600e3 && (!only || only.includes(g.away_team) || only.includes(g.home_team)); });
  for (const g of games) {
    const r = await fetch(`https://api.the-odds-api.com/v4/sports/${sk}/events/${g.id}/odds?apiKey=${KEY}&regions=us,us2&bookmakers=${BOOKS}&markets=${mk}&oddsFormat=american`); left = r.headers.get('x-requests-remaining'); const j = await r.json();
    console.log(`BGAME ${sk} ${g.away_team} @ ${g.home_team} ${g.commence_time} id=${g.id.slice(0, 8)} cost ${r.headers.get('x-requests-last')}`);
    const by = {};   // market|desc|point -> side -> book -> price
    for (const B of j.bookmakers || []) for (const m of B.markets || []) for (const o of m.outcomes || []) {
      const k = `${m.key}|${o.description || ''}|${o.point ?? ''}`; ((by[k] ||= {})[o.name] ||= {})[B.key] = o.price; }
    const out = [];
    for (const [k, sides] of Object.entries(by)) {
      const names = Object.keys(sides); if (names.length < 2) continue;
      for (const nm of names) {
        const dk = sides[nm].draftkings; if (!dk) continue;
        const others = Object.keys(sides[nm]).filter((b) => b !== 'draftkings' && names.every((n2) => sides[n2][b]));
        if (others.length < 2) continue;
        const pf = med(others.map((b) => { const a = imp(sides[nm][b]), c = names.filter((n2) => n2 !== nm).map((n2) => imp(sides[n2][b])).reduce((x, y) => x + y, 0); return a / (a + c); }));
        const [mkey, desc, pt] = k.split('|'); let model = null;
        if (sk === 'basketball_nba' && desc) { const fr = fpRows.find((x) => pn(x.player) === pn(desc) && x.mk === mkey && x.side === nm && Number(x.line) === Number(pt)); if (fr) model = fr.p_model; }
        const p = model != null ? (pf + model) / 2 : pf, dec = dk > 0 ? 1 + dk / 100 : 1 + 100 / -dk;
        out.push({ mkey, desc, nm, pt, dk, pf: +pf.toFixed(3), model, p: +p.toFixed(3), edge: +(p * dec - 1).toFixed(3), n: others.length });
      }
    }
    for (const x of out.filter((x) => x.dk >= -260 && x.p >= 0.5).sort((a, b) => b.edge - a.edge).slice(0, 40)) console.log(`BLEG ${x.mkey} | ${x.desc} ${x.nm} ${x.pt} | DK ${x.dk} | mkt ${(x.pf * 100).toFixed(0)}% model ${x.model ?? '-'} blend ${(x.p * 100).toFixed(0)}% | edge ${(x.edge * 100).toFixed(1)}% | books ${x.n}`);
  }
}
console.log('BEND credits left', left);
