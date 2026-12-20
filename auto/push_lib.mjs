// Web push for the Deep Edge home-screen app (Dec 20). Sends the same discreet alerts as ntfy, but the tap opens the installed app, not Safari.
// Keys: auto/push_keys.json = { pub, enc } where enc is the VAPID private key encrypted (AES-256-GCM, scrypt) with a secret only Actions has (ODDS_API_KEY).
// Subscription: auto/push_sub.json = { enc } (same scheme). Nothing here can place a bet. A failure never stops a scan.
import fs from 'node:fs';
import crypto from 'node:crypto';
const SECRET = () => process.env.ODDS_API_KEY || '';
export function seal(text) {
  const salt = crypto.randomBytes(16), iv = crypto.randomBytes(12);
  const key = crypto.scryptSync(SECRET(), salt, 32);
  const c = crypto.createCipheriv('aes-256-gcm', key, iv);
  const ct = Buffer.concat([c.update(text, 'utf8'), c.final()]);
  return [salt, iv, c.getAuthTag(), ct].map((b) => b.toString('base64')).join('.');
}
export function open(s) {
  const [salt, iv, tag, ct] = s.split('.').map((x) => Buffer.from(x, 'base64'));
  const key = crypto.scryptSync(SECRET(), salt, 32);
  const d = crypto.createDecipheriv('aes-256-gcm', key, iv); d.setAuthTag(tag);
  return Buffer.concat([d.update(ct), d.final()]).toString('utf8');
}
export async function pushSend({ title = 'Message', body = '', url = 'https://random228967.github.io/Cbb-/' }) {
  try {
    if (!SECRET() || !fs.existsSync('auto/push_keys.json') || !fs.existsSync('auto/push_sub.json')) return 'push: not set up';
    const keys = JSON.parse(fs.readFileSync('auto/push_keys.json', 'utf8'));
    const subs = JSON.parse(open(JSON.parse(fs.readFileSync('auto/push_sub.json', 'utf8')).enc));
    const webpush = (await import('web-push')).default;
    webpush.setVapidDetails('mailto:alerts@example.com', keys.pub, open(keys.enc));
    const list = Array.isArray(subs) ? subs : [subs];
    let ok = 0;
    for (const s of list) { try { await webpush.sendNotification(s, JSON.stringify({ title, body, url }), { TTL: 3600, urgency: 'high' }); ok++; } catch (e) { console.log('push fail', e.statusCode || e.message); } }
    return `push: sent ${ok}/${list.length}`;
  } catch (e) { return 'push error: ' + e.message; }
}
