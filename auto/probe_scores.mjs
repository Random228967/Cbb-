import fs from 'node:fs'; import zlib from 'node:zlib';
for (const SPORT of ['ncaa-basketball', 'nba-basketball']) {
  Object.assign(process.env, { SPORT, START: '20261209', END: '20261212', OUT: '/tmp/sc_' + SPORT });
  await import('./sbr_multi.mjs?' + SPORT);
  const dir = `/tmp/sc_${SPORT}/sbr2/${SPORT}`;
  for (const f of fs.readdirSync(dir)) for (const l of zlib.gunzipSync(fs.readFileSync(`${dir}/${f}`)).toString().split('\n').filter(Boolean)) {
    const g = JSON.parse(l); if (g.status === 'Final') console.log('SCORE ' + JSON.stringify({ lg: SPORT, day: g.day, start: g.start, home: g.home, away: g.away, hs: g.hs, as: g.as }));
  }
}
