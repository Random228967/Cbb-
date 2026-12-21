// One-off (Dec 21): dry-run the scanner with the full unmatched-Pinnacle list + every Pinnacle game listed. No saves, no alerts.
import fs from 'node:fs';
let s = fs.readFileSync('auto/ev_scan.mjs', 'utf8');
s = s.replace('pinStats.unmatched.length < 12', 'pinStats.unmatched.length < 999')
     .replace("pinStats.unmatched.push(`${cfg.label}: ${G.away} @ ${G.home}`)", "pinStats.unmatched.push(`${cfg.label}: ${G.away} @ ${G.home} ${String(G.start).slice(5,16)}`)")
     .replace("unmatched e.g. ${pinStats.unmatched.join('; ')}", "unmatched:\\nUNM ${pinStats.unmatched.join('\\nUNM ')}");
fs.writeFileSync('auto/_dbg_scan.mjs', s);
process.env.DRY_RUN = '1'; process.env.DEBUG = '1'; process.env.FULL = '1';
await import('./_dbg_scan.mjs');
