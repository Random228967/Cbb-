// One-off (user-requested): current DK/FD/Fanatics prices for specific players. ARGS = comma list "eventId:Player Name|mk|side|line".
const KEY = process.env.ODDS_API_KEY, want = (process.env.ARGS || '').split(';').filter(Boolean).map((s) => { const [e, p, mk, side, line] = s.split('|'); return { e, p, mk, side, line: Number(line) }; });
for (const e of [...new Set(want.map((w) => w.e))]) {
  const mks = [...new Set(want.filter((w) => w.e === e).map((w) => w.mk))].join(',');
  const r = await fetch(`https://api.the-odds-api.com/v4/sports/basketball_nba/events/${e}/odds?apiKey=${KEY}&regions=us&bookmakers=draftkings,fanduel,fanatics&markets=${mks}&oddsFormat=american`);
  const left = r.headers.get('x-requests-remaining'); const j = await r.json();
  for (const w of want.filter((x) => x.e === e)) {
    const out = [];
    for (const b of j.bookmakers || []) { const m = (b.markets || []).find((x) => x.key === w.mk); if (!m) continue;
      const os = m.outcomes.filter((o) => o.description === w.p && o.name === w.side); for (const o of os) out.push(`${b.key} ${o.point} ${o.price > 0 ? '+' : ''}${o.price}`); }
    console.log(`LIVE ${w.p} ${w.side} ${w.line} ${w.mk}: ${out.join(' | ') || 'no price'}`);
  }
  console.log('credits left', left);
}
