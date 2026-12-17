const K = process.env.FANTASYPROS_API_KEY, O = process.env.ODDS_API_KEY, FP = 'https://api.fantasypros.com/public/v2/json', H = { 'x-api-key': K, accept: 'application/json' };
const get = async (u) => { try { const r = await fetch(u, { headers: H }); const t = await r.text(); try { return JSON.parse(t); } catch { return t.slice(0, 200); } } catch (e) { return String(e); } };
const yr = 2026, wk = 15;
for (const week of [14, 15]) {
  const c = await get(`${FP}/nfl/${yr}/consensus-rankings?position=WR&type=weekly&scoring=PPR&week=${week}`);
  const pl = (c && c.players) || [];
  console.log('WEEK', week, 'players', pl.length, 'week field', c && c.week);
  const e = pl.filter((p) => /Evans/i.test(p.player_name) || /Evans/i.test(p.name || ''));
  console.log('EV', JSON.stringify(e).slice(0, 600));
  if (pl[0]) console.log('SAMPLE', JSON.stringify(pl[0]).slice(0, 300));
  await new Promise((r) => setTimeout(r, 2000));
}
const pr = await get(`${FP}/nfl/${yr}/projections?position=WR&week=14&scoring=PPR`);
const pp = (pr && pr.players) || []; console.log('PROJ', pp.length, JSON.stringify(pp.filter((p) => /Evans/i.test(p.name || p.player_name || '')) ).slice(0, 700));
const nw = await get(`${FP}/nfl/news?limit=60`); const items = (nw && nw.items) || []; console.log('NEWS', items.filter((n) => /Evans|49ers|Chargers/i.test(JSON.stringify(n))).map((n) => `${n.created} ${n.title}`).slice(0, 8));
const ev = await (await fetch(`https://api.the-odds-api.com/v4/sports/americanfootball_nfl/events?apiKey=${O}`)).json();
const g = ev.find((x) => /San Francisco/.test(x.away_team + x.home_team) && /Chargers/.test(x.away_team + x.home_team));
console.log('GAME', g && g.id, g && g.commence_time);
if (g) { const r = await (await fetch(`https://api.the-odds-api.com/v4/sports/americanfootball_nfl/events/${g.id}/odds?apiKey=${O}&bookmakers=draftkings,fanduel,fanatics,betmgm,caesars,pinnacle&markets=player_reception_yds,player_receptions&oddsFormat=american`)).json();
  for (const b of r.bookmakers || []) for (const m of b.markets) for (const o of m.outcomes) if (/Evans/.test(o.description)) console.log('LINE', b.key, m.key, o.name, o.point, o.price); }
