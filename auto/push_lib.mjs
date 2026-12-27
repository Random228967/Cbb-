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
// Fingerprint of each alert address in use (for health.json): the app compares it with the phone's own address and says so when they differ. One-way, so the address itself stays private.
export function pushIds() {
  try { const subs = JSON.parse(open(JSON.parse(fs.readFileSync('auto/push_sub.json', 'utf8')).enc)); return (Array.isArray(subs) ? subs : [subs]).map((s) => crypto.createHash('sha256').update(s.endpoint).digest('hex').slice(0, 16)); } catch (e) { return null; }
}
export async function pushSend({ title = 'Message', body = '', url = 'https://random228967.github.io/Cbb-/' }) {
  try {
    if (!SECRET() || !fs.existsSync('auto/push_keys.json') || !fs.existsSync('auto/push_sub.json')) return 'push: not set up';
    const keys = JSON.parse(fs.readFileSync('auto/push_keys.json', 'utf8'));
    // Dec 21 fix: a scan window runs up to 5.5 h on its starting checkout, so a re-subscribed phone got nothing until the next window. Read the newest copy first.
    let subRaw = fs.readFileSync('auto/push_sub.json', 'utf8');
    const repo = process.env.GITHUB_REPOSITORY, tok = process.env.GITHUB_TOKEN;
    if (repo && tok) try { const r = await fetch(`https://api.github.com/repos/${repo}/contents/auto/push_sub.json?ref=main`, { headers: { Authorization: `Bearer ${tok}`, Accept: 'application/vnd.github.raw+json' }, signal: AbortSignal.timeout(8000) }); if (r.ok) { const t = await r.text(); if (JSON.parse(t).enc) subRaw = t; } } catch (e) { /* use the checkout copy */ }
    const subs = JSON.parse(open(JSON.parse(subRaw).enc));
    const webpush = (await import('web-push')).default;
    webpush.setVapidDetails('mailto:alerts@example.com', keys.pub, open(keys.enc));
    const list = Array.isArray(subs) ? subs : [subs];
    let ok = 0; const at = new Date().toISOString();   // Dec 26: the phone saves this next to its arrival time. TTL 3 h (was 1 h): a phone that is off or offline longer than an hour lost the alert for good
    for (const s of list) { try { await webpush.sendNotification(s, JSON.stringify({ title, body, url, at }), { TTL: 3 * 3600, urgency: 'high' }); ok++; } catch (e) { console.log('push fail', e.statusCode || e.message); } }
    return `push: sent ${ok}/${list.length}`;
  } catch (e) { return 'push error: ' + e.message; }
}
