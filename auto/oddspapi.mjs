// OddsPapi kill-check (Dec 21 2026, user-approved). Research only: free plan = 250 requests/month, so each run uses at most ~4.
// Needs the GitHub secret ODDSPAPI_KEY. Run: probe.yml script=oddspapi.mjs. Question: does the free plan carry NBA / college lines (and player
// props) at DraftKings, FanDuel, Fanatics and Pinnacle, and are they fresh? If not, it is not worth wiring in.
const K = process.env.ODDSPAPI_KEY; if (!K) { console.log('ODDSPAPI_KEY is not set: add it in GitHub (Settings > Secrets and variables > Actions).'); process.exit(0); }
const B = 'https://api.oddspapi.io/v4', sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const get = async (p) => { await sleep(2500); const r = await fetch(`${B}${p}${p.includes('?') ? '&' : '?'}apiKey=${encodeURIComponent(K)}`, { signal: AbortSignal.timeout(30000) }); const t = await r.text(); console.log(p, 'HTTP', r.status, t.length, 'chars'); try { return JSON.parse(t); } catch (e) { console.log(t.slice(0, 200).split(K).join('***')); return null; } };
const acct = await get('/account'), sub = (acct?.subscriptions || []).find((x) => x.is_active); console.log('plan active', !!sub, 'books', Object.keys(sub?.bookmakers || {}).length);   // never print the account itself: public logs
const T = await get('/tournaments?sportId=11'), L = Array.isArray(T) ? T : T?.data || [];
const want = L.filter((t) => /^(nba|ncaa.*|.*ncaa)/i.test(t.tournamentName || '') && !/women|2k|summer/i.test(t.tournamentName)); console.log('tournaments', JSON.stringify(want.slice(0, 8)));
const nba = L.find((t) => /^nba$/i.test(t.tournamentName || '')) || want[0];
if (nba) for (const b of ['draftkings', 'pinnacle']) {
  const O = await get(`/odds-by-tournaments?bookmaker=${b}&tournamentIds=${nba.tournamentId}`), F = Array.isArray(O) ? O : O?.data || [];
  const ms = new Set(); let players = 0; for (const f of F) for (const m of Object.entries(f.bookmakerOdds?.[b]?.markets || {})) { ms.add(m[0]); for (const o of Object.values(m[1].outcomes || {})) players += Object.keys(o.players || {}).filter((x) => x !== '0').length; }
  console.log(`${b}: ${F.length} games, ${ms.size} market types, ${players} player prices`); console.log('sample', JSON.stringify(F[0] || O || {}).split(K).join('***').slice(0, 900));
}
