// One-off probe (Dec 14 2026): can the runner read a free public confirmed-starting-goalie source? Delete after use.
const tries = ['https://www.dailyfaceoff.com/starting-goalies/', 'https://api-web.nhle.com/v1/schedule/now'];
for (const u of tries) {
  try {
    const r = await fetch(u, { headers: { 'user-agent': 'Mozilla/5.0 (Deep Edge research)', accept: 'text/html,application/json' } });
    const t = await r.text();
    console.log('URL', u, 'HTTP', r.status, 'len', t.length);
    const m = t.match(/<script id="__NEXT_DATA__"[^>]*>([\s\S]*?)<\/script>/);
    if (m) { const j = JSON.parse(m[1]); const s = JSON.stringify(j); console.log('NEXT_DATA keys', Object.keys(j.props?.pageProps || {}).join(',')); 
      const pp = j.props?.pageProps || {}; const g = pp.data || pp.games || pp.goalies; console.log('SAMPLE', JSON.stringify(g)?.slice(0, 2500)); }
    else console.log('HEAD', t.slice(0, 300).replace(/\s+/g, ' '));
  } catch (e) { console.log('ERR', u, e.message); }
}
