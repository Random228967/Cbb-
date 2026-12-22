// RESEARCH ONLY (Dec 22 2026, S4): NBA official 15-minute injury reports -> status changes per game day. -> odds-data inj_hist/<date>.json = [[time, team line, player, from, to], ...]
import fs from 'node:fs'; import { execFileSync } from 'node:child_process';
process.env.INJ_LIB = '1'; const { parseReport } = await import('./inj_test.mjs'); const { FROM, TO, OUT = 'od' } = process.env, D = `${OUT}/inj_hist`; fs.mkdirSync(D, { recursive: true });
for (let t = Date.parse(FROM + 'T12:00:00Z'); t <= Date.parse(TO + 'T12:00:00Z'); t += 864e5) { const d = new Date(t).toISOString().slice(0, 10), f = `${D}/${d}.json`; if (fs.existsSync(f)) continue; const st = {}, ch = []; let n = 0;
  for (let m = 9 * 60; m <= 22 * 60 + 30; m += 15) { const h = Math.floor(m / 60), s = `${d}_${String(((h + 11) % 12) + 1).padStart(2, '0')}_${String(m % 60).padStart(2, '0')}${h < 12 ? 'AM' : 'PM'}`;
    try { const r = await fetch(`https://ak-static.cms.nba.com/referee/injury/Injury-Report_${s}.pdf`, { signal: AbortSignal.timeout(20000) }); if (!r.ok) continue; fs.writeFileSync('/tmp/i.pdf', Buffer.from(await r.arrayBuffer())); const P = parseReport(execFileSync('pdftotext', ['-layout', '/tmp/i.pdf', '-'], { encoding: 'utf8' })); n++; for (const [p, x] of P) if (st[p] !== x) { ch.push([m, p, st[p] || null, x]); st[p] = x; } } catch (e) { /* skip one report */ }
    await new Promise((r) => setTimeout(r, 250)); }
  if (n) fs.writeFileSync(f, JSON.stringify({ reports: n, ch })); console.log(d, n, 'reports', ch.length, 'changes', ch.filter((c) => c[3] === 'Out' && c[2]).length, 'newly out'); }
