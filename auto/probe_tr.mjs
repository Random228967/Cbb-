// one-off (Dec 23): sample Talisman Red women's college game predictions page (public). Delete after use.
const base = 'https://talismanred.com/ratings/whoops/';
const get = async (u) => { const r = await fetch(u, { headers: { 'user-agent': 'Mozilla/5.0 research' }, signal: AbortSignal.timeout(30000) }); return [r.status, await r.text()]; };
const [s, h] = await get(base); console.log('index', s, h.length);
const links = [...h.matchAll(/href="([^"]+)"/g)].map((m) => m[1]); console.log('links', links.slice(0, 60).join(' | '));
for (const l of links.filter((x) => /pred|game|\.txt/i.test(x)).slice(0, 4)) {
  const u = new URL(l, base).href; try { const [s2, t] = await get(u); console.log('\n=== ', u, s2, t.length, '\n', t.replace(/<[^>]+>/g, ' ').replace(/\s+\n/g, '\n').slice(0, 2500)); } catch (e) { console.log(u, 'ERR', e.message); }
}
try { const [s3, r] = await get('https://talismanred.com/robots.txt'); console.log('robots', s3, r.slice(0, 400)); } catch (e) { console.log('robots ERR', e.message); }
