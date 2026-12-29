// PASSWORD LOCK (user request, Dec 26 2026; live Dec 28 2026). Files named in .gitattributes with filter=lock are scrambled when git saves them and unscrambled in each job's own working copy,
// so the jobs' scripts keep reading and writing normal files. AES-256-GCM; key = PBKDF2-SHA256 (600,000 rounds) of the password in the GitHub secret APP_KEY. The password and the key are never printed or committed.
// Same text in = same scrambled text out (the nonce is an HMAC of the text), so an unchanged file never looks changed to git.
// Usage: node auto/lock.mjs setup | clean <file> | smudge <file> | check | log <run id or -> | wrap <public key>
// In a chat (no GitHub secrets there): bash auto/chat_unlock.sh, which fetches the key made from the password, never the password.
import { pbkdf2Sync, createHmac, createCipheriv, createDecipheriv, createPublicKey, publicEncrypt, constants } from 'node:crypto'; import { gzipSync, gunzipSync } from 'node:zlib'; import fs from 'node:fs'; import path from 'node:path'; import { execFileSync } from 'node:child_process';
export const MAGIC = 'DELOCK1.', SALT = 'deep-edge-lock-v1', ROUNDS = 600000;
export const derive = (pw) => pbkdf2Sync(String(pw).trim(), SALT, ROUNDS, 64, 'sha256');   // first half encrypts, second half makes the nonce
export const isLocked = (t) => String(t).startsWith(MAGIC);
export function seal(text, key) {
  const pt = Buffer.from(text), iv = createHmac('sha256', key.subarray(32)).update(pt).digest().subarray(0, 12), c = createCipheriv('aes-256-gcm', key.subarray(0, 32), iv);
  return MAGIC + Buffer.concat([iv, c.update(gzipSync(pt, { level: 9 })), c.final(), c.getAuthTag()]).toString('base64') + '\n';
}
export function open(t, key) {
  const b = Buffer.from(String(t).trim().slice(MAGIC.length), 'base64'), d = createDecipheriv('aes-256-gcm', key.subarray(0, 32), b.subarray(0, 12)); d.setAuthTag(b.subarray(-16));
  let z; try { z = Buffer.concat([d.update(b.subarray(12, -16)), d.final()]); } catch (e) { throw new Error('wrong password or damaged file'); } return gunzipSync(z).toString('utf8');
}
const chatKey = path.join(process.env.HOME || '/tmp', '.deep_edge', 'lock_key');   // where auto/chat_unlock.sh leaves it
const keyFile = () => process.env.LOCK_KEY_FILE || (process.env.RUNNER_TEMP ? path.join(process.env.RUNNER_TEMP, '.lock_key') : fs.existsSync(chatKey) ? chatKey : '/tmp/.lock_key');
export function loadKey() { if (fs.existsSync(keyFile())) return fs.readFileSync(keyFile()); if (process.env.APP_KEY) return derive(process.env.APP_KEY); throw new Error('no lock key: run "node auto/lock.mjs setup" with APP_KEY set'); }
const g = (...a) => execFileSync('git', a, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], maxBuffer: 1 << 28 });
function main([cmd, file]) {
  if (cmd === 'setup') {
    if (!process.env.APP_KEY && !(process.env.LOCK_KEY_FILE && fs.existsSync(keyFile()))) { console.error('::error::APP_KEY is not set, so the locked files cannot be opened. Stopping before anything is overwritten.'); process.exit(1); }
    if (process.env.APP_KEY) fs.writeFileSync(keyFile(), derive(process.env.APP_KEY), { mode: 0o600 }); const me = path.resolve(process.argv[1]), copy = path.join(path.dirname(keyFile()), 'lock.mjs'); if (me !== copy) fs.copyFileSync(me, copy);   // a copy outside the repo: git may replace the repo's files while the filter runs
    const L = locked(), todo = L.filter((f) => fs.existsSync(f) && isLocked(fs.readFileSync(f, 'utf8'))).map((f) => [f, open(fs.readFileSync(f, 'utf8'), loadKey())]);   // a wrong password throws here, before any file or git setting is changed
    const run = (c) => `LOCK_KEY_FILE='${keyFile()}' node '${copy}' ${c} %f`; g('config', 'filter.lock.clean', run('clean')); g('config', 'filter.lock.smudge', run('smudge')); g('config', 'filter.lock.required', 'true');
    for (const [f, t] of todo) fs.writeFileSync(f, t); for (let i = 0; i < todo.length; i += 50) g('add', '--', ...todo.slice(i, i + 50).map((x) => x[0]));
    console.log(`lock ready: ${L.length} files`); return;
  }
  if (cmd === 'check') { const bad = locked().filter((f) => !isLocked(execFileSync('git', ['cat-file', 'blob', `HEAD:${f}`], { encoding: 'utf8', maxBuffer: 1 << 28 }))); if (bad.length) { console.error('::error::saved without the lock: ' + bad.join(', ')); process.exit(1); } console.log('all locked files are scrambled in git'); return; }
  if (cmd === 'wrap') { const k = createPublicKey({ key: Buffer.from(file, 'base64'), format: 'der', type: 'spki' }); if (k.asymmetricKeyType !== 'rsa' || k.asymmetricKeyDetails.modulusLength < 3072) throw new Error('bad public key'); console.log('WRAPPED.' + publicEncrypt({ key: k, padding: constants.RSA_PKCS1_OAEP_PADDING, oaepHash: 'sha256' }, loadKey()).toString('base64')); return; }
  if (cmd === 'log') {   // opens the scrambled parts of a job log (auto/quiet.mjs)
    const api = (...a) => execFileSync('gh', ['api', ...a], { encoding: 'utf8', maxBuffer: 1 << 28 }), R = process.env.LOCK_REPO || 'Random228967/Cbb-';
    const show = (t) => { for (const m of t.matchAll(/DELOCK1\.[A-Za-z0-9+/=]+|Step (?:ok|FAILED).*/g)) process.stdout.write(isLocked(m[0]) ? open(m[0], loadKey()) : `[${m[0]}]\n`); };
    if (file === '-') return show(fs.readFileSync(0, 'utf8'));
    for (const l of api(`repos/${R}/actions/runs/${file}/jobs`, '--jq', '.jobs[]|"\\(.id) \\(.name)"').trim().split('\n')) { console.log('== ' + l); show(api(`repos/${R}/actions/jobs/${l.split(' ')[0]}/logs`)); } return;
  }
  const t = fs.readFileSync(0, 'utf8');
  if (cmd === 'clean') process.stdout.write(isLocked(t) || !t ? t : saved(file, t, loadKey()) || seal(t, loadKey()));
  else if (cmd === 'smudge') process.stdout.write(isLocked(t) ? open(t, loadKey()) : t);   // not locked yet (before the switch): passes through
  else { console.error('usage: setup | clean | smudge | check | log | wrap'); process.exit(2); }
}
// Dec 29 2026 fix: gzip bytes differ between Node versions, so the same text could scramble differently on two machines; git then saw a change that was not there and pull/push jammed. Same text as the saved copy = the saved copy, byte for byte.
function saved(file, t, key) { for (const r of ['', 'HEAD']) { try { const b = g('cat-file', 'blob', `${r}:${file}`); if (isLocked(b) && open(b, key) === t) return b; } catch { /* new file, or saved with another key */ } } return null; }
function locked() { const all = g('ls-files').split('\n').filter(Boolean); if (!all.length) return []; return execFileSync('git', ['check-attr', '--stdin', 'filter'], { input: all.join('\n'), encoding: 'utf8', maxBuffer: 1 << 28 }).split('\n').filter((l) => l.endsWith(': filter: lock')).map((l) => l.slice(0, -': filter: lock'.length)); }
if (/lock\.mjs$/.test(process.argv[1] || '')) main(process.argv.slice(2));
