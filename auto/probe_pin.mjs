// one-off (Dec 14): check whether Pinnacle's public guest feed still answers from a GitHub runner (scanner's Pinnacle archive stopped
// updating after 12:08 UTC). Same headers the scanner uses. Delete after use.
const PIN = 'https://guest.api.arcadia.pinnacle.com/0.1';
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36';
const H = { 'user-agent': UA, accept: 'application/json', origin: 'https://www.pinnacle.com', referer: 'https://www.pinnacle.com/' };
for (const u of [`${PIN}/sports/4/leagues?all=false`, `${PIN}/sports/19/leagues?all=false`]) {
  try { const r = await fetch(u, { headers: H }); const t = await r.text(); console.log(u, r.status, t.length, t.slice(0, 300).replace(/\s+/g, ' ')); }
  catch (e) { console.log(u, 'ERR', e.message); }
}
