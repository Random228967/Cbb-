for (const u of ['https://fanatics.onelink.me/.well-known/apple-app-site-association', 'https://www.betfanatics.com/.well-known/apple-app-site-association']) {
  const j = await (await fetch(u)).json();
  for (const d of j.applinks.details) { const id = d.appID || (d.appIDs || []).join(','); if (/com\.fbg\.sportsbook(,|$)/.test(id) || id === 'SU965TD59Y.com.fbg.sportsbook') console.log('AASA', u.split('/')[2], id, JSON.stringify(d.paths || d.components)); }
}
