// One-off recheck (Dec 23): latest injury statuses, 0 Odds API credits.
import fs from 'node:fs'; import { execSync } from 'node:child_process';
try { const inj = await (await fetch('https://site.api.espn.com/apis/site/v2/sports/basketball/nba/injuries')).json(); for (const t of inj.injuries || []) for (const p of t.injuries || []) console.log('II', t.displayName, '|', p.athlete?.displayName, '|', p.status, '|', p.date, '|', (p.shortComment || '').slice(0, 160)); } catch (e) { console.log('INJERR', e.message); }
try { execSync('npm install --no-save pdf-parse@1.1.1 --silent'); } catch (e) { console.log('NPMERR'); }
for (const s of ['06_00PM', '05_45PM', '05_30PM', '05_15PM', '05_00PM']) { const r = await fetch(`https://ak-static.cms.nba.com/referee/injury/Injury-Report_2026-12-23_${s}.pdf`); console.log('PDF', s, r.status); if (!r.ok) continue;
  const { createRequire } = await import('node:module'); const pdf = createRequire(process.cwd() + '/x.js')('pdf-parse/lib/pdf-parse.js'); const t = (await pdf(Buffer.from(await r.arrayBuffer()))).text; console.log('PDFTEXT_START\n' + t + '\nPDFTEXT_END'); break; }
