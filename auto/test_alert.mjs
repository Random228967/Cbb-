import fs from 'node:fs';
const n = JSON.parse(fs.readFileSync('auto/notify.json', 'utf8'));
const r = await fetch(`https://ntfy.sh/${n.ntfy_topic}`, { method: 'POST', body: 'Got one for 7:00 PM. Tap to see it. (test)', headers: { Title: n.title || 'Message', Priority: 'default', Click: 'https://sportsbook.fanduel.com/', Actions: 'view, Open, https://sportsbook.fanduel.com/' } });
console.log('ntfy', r.status, (await r.text()).slice(0, 120));
