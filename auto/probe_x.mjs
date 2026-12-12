const sj = await (await fetch('https://site.api.espn.com/apis/site/v2/sports/basketball/nba/summary?event=401909456')).json();
const st = sj.header.competitions[0].status;
console.log('PGJ ' + JSON.stringify({ period: st.period, clock: st.displayClock, state: st.type.state, detail: st.type.shortDetail, score: sj.header.competitions[0].competitors.map((c) => c.team.abbreviation + ' ' + c.score),
  players: (sj.boxscore.players || []).flatMap((t) => { const s = t.statistics[0]; const L = (s.keys || s.labels).map((x) => String(x).toLowerCase()); return s.athletes.map((a) => ({ n: a.athlete.displayName, t: t.team.abbreviation, dnp: !!a.didNotPlay, L, v: a.stats })); }) }));
