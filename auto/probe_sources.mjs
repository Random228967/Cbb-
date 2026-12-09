// Probe free multi-book odds sources (no keys). Prints status + structure so we can pick a live feed.
const UA = { 'user-agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36', accept: 'application/json,text/html;q=0.9,*/*;q=0.8' };
const today = process.env.DAY || new Date().toISOString().slice(0, 10).replace(/-/g, '');
const iso = d => `${d.slice(0, 4)}-${d.slice(4, 6)}-${d.slice(6, 8)}`;
const HIST = process.env.HIST || '20240115';
const urls = {
  an_v1: `https://api.actionnetwork.com/web/v1/scoreboard/ncaab?period=game&division=D1&date=${today}&bookIds=15,30,68,69,71,75,79,123,247,972,973,974`,
  an_v2: `https://api.actionnetwork.com/web/v2/scoreboard/ncaab?bookIds=15,30,68,69,71,75,79,123&date=${today}&periods=event`,
  an_v1_hist: `https://api.actionnetwork.com/web/v1/scoreboard/ncaab?period=game&division=D1&date=${HIST}&bookIds=15,30,68,69,71,75,79,123`,
  an_books: `https://api.actionnetwork.com/web/v1/books`,
  sbr_today: `https://www.sportsbookreview.com/betting-odds/ncaa-basketball/?date=${iso(today)}`,
  sbr_hist: `https://www.sportsbookreview.com/betting-odds/ncaa-basketball/?date=${iso(HIST)}`,
  sbr_hist_tot: `https://www.sportsbookreview.com/betting-odds/ncaa-basketball/totals/full-game/?date=${iso(HIST)}`,
  bovada: `https://www.bovada.lv/services/sports/event/coupon/events/A/description/basketball/college-basketball?marketFilterId=def&preMatchOnly=true&lang=en`,
  espn_sb: `https://site.api.espn.com/apis/site/v2/sports/basketball/mens-college-basketball/scoreboard?dates=${today}&groups=50&limit=5`,
};
const show = (o, d = 0) => {
  if (d > 3 || o == null) return typeof o;
  if (Array.isArray(o)) return `[${o.length}] ${o.length ? show(o[0], d + 1) : ''}`;
  if (typeof o === 'object') return '{' + Object.keys(o).slice(0, 14).map(k => `${k}:${d < 2 ? show(o[k], d + 1) : typeof o[k]}`).join(', ') + '}';
  return typeof o;
};
for (const [k, u] of Object.entries(urls)) {
  try {
    const r = await fetch(u, { headers: UA });
    const t = await r.text();
    console.log(`\n=== ${k} ${r.status} ${r.headers.get('content-type')} len=${t.length}`);
    if (k.startsWith('sbr')) {
      const m = t.match(/<script id="__NEXT_DATA__" type="application\/json">(.*?)<\/script>/s);
      if (!m) { console.log('no __NEXT_DATA__', t.slice(0, 300)); continue; }
      const j = JSON.parse(m[1]);
      const pp = j.props?.pageProps || {};
      console.log('pageProps keys:', Object.keys(pp));
      const tables = pp.oddsTables || [];
      console.log('oddsTables:', tables.length);
      const rows = tables[0]?.oddsTableModel?.gameRows || [];
      console.log('gameRows:', rows.length);
      if (rows[0]) {
        const g = rows[0];
        console.log('gameView:', JSON.stringify(g.gameView).slice(0, 700));
        console.log('oddsViews n=', (g.oddsViews || []).length, 'books=', (g.oddsViews || []).map(v => v?.sportsbook).join(','));
        console.log('oddsView[0]:', JSON.stringify((g.oddsViews || []).find(Boolean)).slice(0, 900));
        console.log('opening?', JSON.stringify(g.openingLineViews || g.openingLine || null).slice(0, 400));
      }
    } else if (k === 'espn_sb') {
      const j = JSON.parse(t); const ev = j.events?.[0];
      if (ev) {
        const r2 = await fetch(`https://sports.core.api.espn.com/v2/sports/basketball/leagues/mens-college-basketball/events/${ev.id}/competitions/${ev.id}/odds`, { headers: UA });
        const o = await r2.json();
        console.log('espn providers now:', (o.items || []).map(i => i.provider?.name).join(', '));
      }
    } else {
      let j; try { j = JSON.parse(t); } catch { console.log(t.slice(0, 300)); continue; }
      console.log(show(j));
      const games = j.games || j[0]?.events || j.events || [];
      if (games.length) console.log('n games/events:', games.length, '\nsample:', JSON.stringify(games[0]).slice(0, 1200));
    }
  } catch (e) { console.log(`\n=== ${k} ERROR ${e.message}`); }
}
