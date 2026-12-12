const n = JSON.parse((await import('node:fs')).readFileSync('auto/notify.json', 'utf8'));
const r = await fetch(`https://ntfy.sh/${n.ntfy_topic}`, { method: 'POST', body: 'Check done: same plan as earlier.', headers: { Title: 'Message', Priority: 'default', Click: 'https://random228967.github.io/Cbb-/' } });
console.log('PG sent', r.status);
