// Dec 20: test push to the alert topic, sent from Actions (the shell can't reach ntfy.sh).
import { readFileSync } from 'node:fs';
const topic = process.env.NTFY_TOPIC || JSON.parse(readFileSync('auto/notify.json', 'utf8')).ntfy_topic;
const r = await fetch(`https://ntfy.sh/${topic}`, { method: 'POST', body: 'Test: bet-now alerts can reach you.', headers: { Title: 'Message', Priority: 'high', Click: 'https://random228967.github.io/Cbb-/' } });
console.log('NTFY_TEST status', r.status, r.ok);
