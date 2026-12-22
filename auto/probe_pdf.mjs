import { execSync, execFileSync } from 'node:child_process'; import fs from 'node:fs';
process.env.INJ_LIB = '1'; const { parseReport } = await import('./inj_test.mjs');
execSync('sudo apt-get update -qq && sudo apt-get install -y -qq poppler-utils', { stdio: 'ignore' });
const r = await fetch('https://ak-static.cms.nba.com/referee/injury/Injury-Report_2026-12-21_05_00PM.pdf'); console.log('PDF', r.status);
fs.writeFileSync('/tmp/i.pdf', Buffer.from(await r.arrayBuffer())); const t = execFileSync('pdftotext', ['-layout', '/tmp/i.pdf', '-'], { encoding: 'utf8' }), P = parseReport(t), c = {};
for (const x of P) c[x[1]] = (c[x[1]] || 0) + 1; const raw = {}; for (const m of t.matchAll(/\b(Out|Questionable|Doubtful|Probable|Available)\b/g)) raw[m[1]] = (raw[m[1]] || 0) + 1;
console.log('PDF parsed', JSON.stringify(c), 'raw words', JSON.stringify(raw)); console.log('PDF names', P.filter((x) => x[1] === 'Out').map((x) => x[0]).join('; ')); console.log('PDF text', JSON.stringify(t.slice(0, 700)));
