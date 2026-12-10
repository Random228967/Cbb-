for (const h of ['sportsbook.fanatics.com', 'betfanatics.com', 'www.betfanatics.com', 'fanatics.com', 'sports.fanatics.com', 'app.fanatics.com', 'fanaticssportsbook.onelink.me', 'fanatics.onelink.me']) {
  for (const p of ['/.well-known/apple-app-site-association', '/apple-app-site-association']) {
    try { const r = await fetch('https://' + h + p, { headers: { 'user-agent': 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X)' } }); const t = await r.text();
      console.log('AASA', h + p, r.status, t.replace(/\s+/g, ' ').slice(0, 700)); } catch (e) { console.log('AASA', h + p, 'ERR', e.message); }
  }
}
