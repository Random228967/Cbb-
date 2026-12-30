// Test helper: the scanner saves scrambled files, so open them again in a mocked GitHub state file before a test reads it. node tests/open_state.mjs <state.json>
import fs from 'node:fs'; import { isLocked, loadKey, open } from '../auto/lock.mjs';
const f = process.argv[2], d = JSON.parse(fs.readFileSync(f, 'utf8'));
for (const c of Object.values(d.files || {})) { const t = Buffer.from(c.c, 'base64').toString('utf8'); if (isLocked(t)) c.c = Buffer.from(open(t, loadKey())).toString('base64'); }
fs.writeFileSync(f, JSON.stringify(d));
