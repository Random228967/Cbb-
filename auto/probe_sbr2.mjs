// one-day check of auto/sbr_multi.mjs for each sport
import { execFileSync } from 'node:child_process'; import fs from 'node:fs'; import zlib from 'node:zlib';
const days = { 'nba-basketball': '20250115', 'nhl-hockey': '20250115', 'nfl-football': '20250105', 'college-football': '20241130', 'english-premier-league': '20250118', 'ncaa-basketball': '20250115' };
for (const [s, d] of Object.entries(days)) {
  execFileSync('node', ['auto/sbr_multi.mjs'], { env: { ...process.env, SPORT: s, START: d, END: d, OUT: '/tmp/o' }, stdio: 'inherit' });
  const f = `/tmp/o/sbr2/${s}/${d.slice(0, 6)}.jsonl.gz`;
  if (!fs.existsSync(f)) { console.log(s, 'NO FILE'); continue; }
  const rows = zlib.gunzipSync(fs.readFileSync(f)).toString().split('\n').filter(Boolean).map(JSON.parse);
  const g = rows[0]; const bk = Object.keys(g.books);
  console.log(s, 'games', rows.length, 'score', g.hs, g.as, 'books', bk.join(','), JSON.stringify(g.books[bk[0]]).slice(0, 400));
}
