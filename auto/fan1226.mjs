// One-off: Fanatics boost review Dec 26 (Gemini committee). Delete after.
const O = process.env.ODDS_API_KEY, K = process.env.GEMINI_API_KEY;
const S = 'https://api.the-odds-api.com/v4/sports';
let board = 'live pull unavailable';
try {
  const r0 = await fetch(`${S}/?apiKey=${O}`); const left = Number(r0.headers.get('x-requests-remaining')); console.log('CREDITS before', left);
  if (left > 3050) {
    const ev = await (await fetch(`${S}/americanfootball_nfl/events?apiKey=${O}`)).json();
    const g = ev.find((e) => /Colts/.test(e.home_team) && /Bengals/.test(e.away_team));
    const r = await fetch(`${S}/americanfootball_nfl/events/${g.id}/odds?apiKey=${O}&regions=us,us2&markets=player_anytime_td&oddsFormat=american`);
    const j = await r.json(); console.log('CREDITS after', r.headers.get('x-requests-remaining'), 'kickoff', g.commence_time);
    const rows = [];
    for (const b of j.bookmakers || []) for (const m of b.markets) for (const o of m.outcomes) if (/Marr Chase|Jonathan Taylor/.test(o.description || '')) rows.push(`${b.key} | ${o.description} | ${o.name} | ${o.price} | ${m.last_update}`);
    if (rows.length) board = rows.join('\n');
  }
} catch (e) { console.log('ODDS ERR', e.message); }
console.log('BOARD\n' + board);
const B = 'https://generativelanguage.googleapis.com/v1beta';
const ms = ((await (await fetch(`${B}/models?pageSize=200&key=${K}`)).json()).models || []).filter((m) => (m.supportedGenerationMethods || []).includes('generateContent')).map((m) => m.name.replace('models/', ''));
const model = ms.filter((m) => /^gemini-[\d.]+-flash(-preview)?(-\d+)?$/.test(m)).sort((a, b) => parseFloat(b.split('-')[1]) - parseFloat(a.split('-')[1]))[0] || ms.find((m) => /flash/.test(m));
async function ask(name, prompt, search) {
  const body = { contents: [{ role: 'user', parts: [{ text: prompt }] }], generationConfig: { temperature: 0.3, maxOutputTokens: 8192 } };
  if (search) body.tools = [{ google_search: {} }];
  for (let i = 0; i < 3; i++) {
    const r = await fetch(`${B}/models/${model}:generateContent?key=${K}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
    if (r.status === 429 || r.status === 503) { await new Promise((z) => setTimeout(z, 15000 * (i + 1))); continue; }
    if (!r.ok) { console.log(name, 'HTTP', r.status); return `${name}: no answer`; }
    const j = await r.json(); const t = (j.candidates?.[0]?.content?.parts || []).map((p) => p.text || '').join('');
    console.log(`\n### ${name} (${model})\n${t}`); return `## ${name}\n${t}`;
  }
  console.log(name, 'rate limited'); return `${name}: no answer`;
}
const facts = `Dec 26, 2026, about 3:35 PM ET. NFL Week 16, Bengals at Colts, 4:30 PM ET. Bengals about -7.5 to -8.5, total about 51.5 to 53.5, Colts implied about 22.
Bet under review: Ja'Marr Chase AND Jonathan Taylor each score 1+ touchdown, +175 (boosted from +155) at Fanatics.
Anytime touchdown prices pulled just now (Yes prices include the bookmaker's margin; Circa posts both sides):\n${board}
OFFICIAL INACTIVES (new since the morning): Bengals RB Chase Brown is OUT, Samaje Perine is RB1; WR Colbie Young out. Burrow (ribs) active. Colts OT Wanya Morris and CB Justin Walley out.
Taylor usage: backup Seth McGowan is back; last week Taylor had 11 carries for 16 yards and about 46% of team carries. He has 10 rushing touchdowns this season.
Dimers model this morning, before the inactives: Chase 55.3%, Taylor 54.2%.`;
const end = ' Under 150 words. Give each leg\'s fair chance and the chance both score, as percentages.';
const out = await Promise.all([
  ask('Contrarian', `${facts}\nArgue the strongest case against the usual view of this bet, whichever way that is.${end}`),
  ask('News', `${facts}\nSearch for the latest news, inactives and beat reporter posts on both players and teams. Say what changes either chance and give the time of each report.${end}`, true),
  ask('Blind numbers', `NFL: road team favored by 8, total 52. Player A, road WR1, is priced -185 anytime TD at a typical book. Player B, home lead RB, is priced -145. These one-way prices include a margin. Remove a realistic margin and allow for correlation between opponents.${end}`),
  ask('Script risk', `${facts}\nFocus only on game script: blowout, trailing Colts, goal-line sharing, and whether the two legs help or hurt each other.${end}`),
]);
await ask('Chair', `${facts}\n\nCommittee:\n${out.join('\n\n')}\n\nYou are the chair. +175 needs 36.4% to break even. Check the others' math, do not treat prices with margin as fair chances, and decide BET or PASS. Give the final joint chance and expected value per $1 (joint x 2.75 - 1). Under 120 words.`);
