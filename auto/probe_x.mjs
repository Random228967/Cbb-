const UA = { 'user-agent': 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1' };
for (const u of ['https://sportsbook.fanatics.com/', 'https://www.betfanatics.com/', 'https://www.betfanatics.com/sportsbook', 'https://betfanatics.com/sportsbook/basketball', 'https://www.fanatics.com/sportsbook']) {
  try { const r = await fetch(u, { headers: UA, redirect: 'follow' }); const t = await r.text();
    const links = [...new Set((t.match(/https?:\/\/[a-z0-9.-]*(onelink\.me|app\.link|fanatics[a-z.]*)\/[^"'\s<>\\)]*/gi) || []))].filter((x) => /onelink|app\.link|deeplink|open/i.test(x)).slice(0, 15);
    const schemes = [...new Set(t.match(/\b[a-z][a-z0-9+.-]{2,30}:\/\/(?!www|http)[^"'\s<>]{0,40}/gi) || [])].filter((x) => !/^https?|^wss?|^data|^blob/i.test(x)).slice(0, 15);
    console.log('PG', u, r.status, r.url, '| links', JSON.stringify(links), '| schemes', JSON.stringify(schemes));
  } catch (e) { console.log('PG', u, 'ERR', e.message); }
}
