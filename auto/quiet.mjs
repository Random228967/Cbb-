// QUIET LOGS (password lock, Dec 27 2026). Job logs on a public repo can be read by anyone, so each step of a job that opens the locked files runs through this.
// It runs the step's script the way GitHub would (bash -e), prints only how it ended, and prints everything the script said scrambled with the same key as the files.
// Read a job's log with: node auto/lock.mjs log <run id>
// Used as: defaults: run: shell: node /home/runner/work/_temp/quiet.mjs {0}   (the unlock action puts this file and lock.mjs there)
import { spawn } from 'node:child_process'; import path from 'node:path'; import { fileURLToPath, pathToFileURL } from 'node:url';
if (process.env.SKIP_JOB === '1') { console.log('Step skipped: backup run.'); process.exit(0); }   // set by the unlock action
const { seal, loadKey } = await import(pathToFileURL(path.join(path.dirname(fileURLToPath(import.meta.url)), 'lock.mjs')));
let key; try { key = loadKey(); } catch (e) { console.log('::error::The lock key is missing, so this step was not run.'); process.exit(1); }
const EVERY = Number(process.env.QUIET_EVERY_MS || 5 * 60e3), MAX = 256 * 1024;
const secrets = Object.entries(process.env).filter(([k, v]) => /KEY|TOKEN|SECRET|TOPIC|PASS/i.test(k) && !/FILE|PATH/i.test(k) && String(v).length >= 8).map(([, v]) => v);
let buf = [], size = 0, lines = 0, warn = 0;
function flush() {
  if (!size) return; let t = Buffer.concat(buf).toString('utf8'); buf = []; size = 0;
  for (const s of secrets) t = t.split(s).join('***');
  lines += t.split('\n').length - 1; warn += (t.match(/^::(warning|error)/gm) || []).length;
  process.stdout.write(seal(t, key));
}
const add = (d) => { buf.push(d); size += d.length; if (size >= MAX) flush(); };
const p = spawn('bash', ['-e', ...process.argv.slice(2)], { stdio: ['inherit', 'pipe', 'pipe'] }); p.stdout.on('data', add); p.stderr.on('data', add);
const t = setInterval(flush, EVERY);
for (const s of ['SIGINT', 'SIGTERM']) process.on(s, () => { flush(); p.kill(s); });
let over = false;
function end(code, sig) {
  if (over) return; over = true; clearInterval(t); flush(); const c = code ?? 1;
  console.log(`Step ${c ? 'FAILED (' + (sig || 'exit ' + c) + ')' : 'ok'}: ${lines} log lines saved locked${warn ? `, ${warn} of them warnings` : ''}.`);
  if (c) console.log('::error::This step failed. The details are in the locked log.'); process.exitCode = c; p.stdout.destroy(); p.stderr.destroy();
}
p.on('error', () => end(1)); p.on('close', end); p.on('exit', (c, s) => setTimeout(() => end(c, s), 3000).unref());   // a leftover background process must not hold the step open
