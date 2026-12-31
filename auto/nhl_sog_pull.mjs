const V = {
 dt: ['gameDate<="2023-10-12 23:59:59" and gameDate>="2023-10-10" and gameTypeId=2', '[{"property":"gameId","direction":"ASC"},{"property":"playerId","direction":"ASC"}]'],
 dtsort: ['gameDate<="2023-10-12 23:59:59" and gameDate>="2023-10-10" and gameTypeId=2', '[{"property":"gameDate","direction":"ASC"},{"property":"playerId","direction":"ASC"}]'],
 nosort: ['gameDate<="2023-10-12 23:59:59" and gameDate>="2023-10-10" and gameTypeId=2', ''],
 gid: ['gameId>=2023020001 and gameId<=2023020020', '[{"property":"gameId","direction":"ASC"},{"property":"playerId","direction":"ASC"}]'],
 season: ['gameTypeId=2 and seasonId=20232024', '[{"property":"gameId","direction":"ASC"},{"property":"playerId","direction":"ASC"}]'],
};
for (const rep of ['summary', 'powerplay']) for (const [k, [c, s]] of Object.entries(V)) for (const g of ['isAggregate=false&isGame=true', 'isGame=true']) {
 const r = await fetch(`https://api.nhle.com/stats/rest/en/skater/${rep}?${g}&start=0&limit=100${s ? '&sort=' + encodeURIComponent(s) : ''}&cayenneExp=${encodeURIComponent(c)}`); const t = await r.text(); let j; try { j = JSON.parse(t); } catch {} console.log('rows', rep, k, g, r.status, j?.total, j?.data ? JSON.stringify(j.data[0]) : t.slice(0, 150)); }
