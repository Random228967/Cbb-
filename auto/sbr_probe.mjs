// Diagnostic: shape of the SportsbookReview page data.
const UA = { 'user-agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36', accept: 'text/html' };
const walk = (o, path, depth, out) => { if (depth > 5 || o == null) return; if (Array.isArray(o)) { out.push(`${path}[] len ${o.length}`); if (o.length && typeof o[0] === 'object') walk(o[0], path + '[0]', depth + 1, out); return; }
  if (typeof o === 'object') for (const [k, v] of Object.entries(o)) { const t = Array.isArray(v) ? 'arr' + v.length : typeof v === 'object' && v ? 'obj' : String(v).slice(0, 40); out.push(`${path}.${k}: ${t}`); if (typeof v === 'object') walk(v, `${path}.${k}`, depth + 1, out); } };
for (const url of ['https://www.sportsbookreview.com/betting-odds/nba-basketball/?date=2026-12-16', 'https://www.sportsbookreview.com/betting-odds/nba-basketball/money-line/full-game/?date=2026-12-16']) {
  const r = await fetch(url, { headers: UA }); const t = await r.text(); const m = t.match(/<script id="__NEXT_DATA__" type="application\/json">(.*?)<\/script>/s); const j = JSON.parse(m[1]);
  console.log('SBRURL', url, 'buildId', j.buildId, 'page', j.page);
  const out = []; walk(j.props?.pageProps, 'pp', 0, out); out.slice(0, 40).forEach((x) => console.log('SBRK', x));
  console.log('SBRK hasGameView', /gameView/.test(t), 'hasOddsViews', /oddsViews/.test(t), 'hasOddsTables', /oddsTables/.test(t));
}
