// Weekly refresh of the app's built-in team ratings (index.html RATINGS_RAW_BUILTIN / RATINGS_DATE_BUILTIN).
// Source: MacFax NCAA ratings page (same source as the original ratings). Aborts without changing anything unless
// every team matches the app's list, counts agree, and values are in range.
import fs from 'node:fs';
const URL_ = 'https://macfax.usu.edu/ncaa/ratings';
const ALIAS = { 'Miami (FL)': 'Miami FL', 'NC State': 'N.C. State', 'Miami (OH)': 'Miami OH', 'McNeese': 'McNeese St.', 'Western Mich.': 'Western Michigan',
  'Eastern Mich.': 'Eastern Michigan', 'Cal St. Northridge': 'CSUN', 'UMKC': 'Kansas City', 'SIU Edwardsville': 'SIUE',
  'Southeast Missouri St.': 'Southeast Missouri', 'Nicholls St.': 'Nicholls', 'New Orleans': 'LSU New Orleans' };
const fail = (m) => { console.error('ABORT: ' + m); process.exit(1); };
const r = await fetch(URL_, { headers: { 'user-agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/124.0 Safari/537.36' } });
if (!r.ok) fail('HTTP ' + r.status);
const html = (await r.text()).replace(/\\"/g, '"').replace(/\\u0026/g, '&');
const upd = (html.match(/"Updated ","([A-Z][a-z]{2} \d{1,2}, \d{4})"/) || [])[1];
const re = /\{"teamId":"[^"]+","teamName":"([^"]+)","teamNameAlt":\[[^\]]*\],"conference":"[^"]*".*?"season":"([^"]+)".*?"adjO":([\d.]+),"adjD":([\d.]+),"adjTempo":([\d.]+)/g;
const fresh = new Map(); let m;
while ((m = re.exec(html))) { if (m[2] !== (process.env.SEASON || '2026-27')) continue; fresh.set(ALIAS[m[1]] || m[1], [+m[3], +m[4], +m[5]]); }
const file = 'index.html'; let src = fs.readFileSync(file, 'utf8');
const cur = src.match(/RATINGS_RAW_BUILTIN = '(.*?)';\n/s); if (!cur) fail('ratings string not found');
const old = new Map(cur[1].replace(/\\'/g, "'").split(';').map((x) => { const p = x.split('|'); return [p[0], p.slice(1).map(Number)]; }));
if (fresh.size !== old.size) fail(`team count ${fresh.size} vs ${old.size}`);
for (const k of old.keys()) if (!fresh.has(k)) fail('missing team ' + k);
for (const [k, v] of fresh) { if (!old.has(k)) fail('unknown team ' + k); if (!(v[0] > 80 && v[0] < 140 && v[1] > 85 && v[1] < 135 && v[2] > 58 && v[2] < 80)) fail('out of range ' + k + ' ' + v); }
let sd = 0; for (const [k, v] of fresh) sd += (v[0] - old.get(k)[0]) ** 2; sd = Math.sqrt(sd / fresh.size);
if (sd > 6) fail('average change looks wrong (rms ' + sd.toFixed(1) + ')');
const day = new Date().toISOString().slice(0, 10);
const raw = [...old.keys()].sort().map((k) => `${k}|${fresh.get(k).map((x) => x.toFixed(1)).join('|')}`).join(';').replace(/'/g, "\\'");
src = src.replace(/RATINGS_RAW_BUILTIN = '.*?';\n/s, () => `RATINGS_RAW_BUILTIN = '${raw}';\n`).replace(/RATINGS_DATE_BUILTIN = '[0-9-]+';/, `RATINGS_DATE_BUILTIN = '${day}';`);
fs.writeFileSync(file, src);
console.log(`ok: ${fresh.size} teams, site says updated ${upd}, rms change ${sd.toFixed(2)}, date ${day}`);
