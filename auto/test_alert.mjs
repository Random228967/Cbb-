import fs from 'node:fs';
const n = JSON.parse(fs.readFileSync('auto/notify.json', 'utf8'));
const pick = { s: 'TEST: Lamar Cardinals +1.5', g: 'Lamar Cardinals @ Portland Pilots', l: 'NCAAB', t: '2026-12-10T21:00:00Z', p: -125, b: 'draftkings', f: 0.58, e: 4.0,
  u: 'https://sportsbook.draftkings.com/?outcomes=0HC87627280P150_3', k: 'TEST', a: [['fanduel', -122]] };
const url = n.app_url + '#nupick=' + Buffer.from(JSON.stringify(pick)).toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const r = await fetch(`https://ntfy.sh/${n.ntfy_topic}`, { method: 'POST', body: 'Got one for 4:00 PM. Tap to see it. (test)', headers: { Title: n.title || 'Message', Priority: 'default', Click: url, Actions: `view, Open, ${url}` } });
console.log('ntfy', r.status);
