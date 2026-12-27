// One-off: DK 30% NFL parlay boost Dec 27 (Gemini committee). Delete after.
const K = process.env.GEMINI_API_KEY;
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
const facts = `Sunday Dec 27, 2026, about 3:40 PM ET. FanDuel 30% profit boost (winnings only), $10 max, on a 3+ leg soccer parlay at +100 or longer.
REGULAR PARLAY UNDER REVIEW, three different matches, straight product +140 (about +182 boosted). 90 minutes plus stoppage; a draw loses.
1. FC Porto to beat Nacional at home, Mon Dec 28, 3:45 PM ET (FanDuel -1100). Pinnacle and other books fair 89.7%.
2. Rangers to beat Dundee FC at home, Wed Dec 30, 2:45 PM ET (FanDuel -800). Fair 86.1%.
3. Bournemouth to win at Crystal Palace, Wed Dec 30, 2:30 PM ET (FanDuel -105). Fair 49.5%.
ALTERNATIVES: safer = Porto, Celtic at Dundee United (-240, 68.3%), Norwich home to Charlton (-210, 65%) at +128, 39.8%. Or Leeds at Hull (-130, 54.2%) in place of Bournemouth: +117, 41.9%.`;
const end = ' Under 150 words. Give a win chance for each leg and for the parlay, as percentages.';
const out = await Promise.all([
  ask('Contrarian', `${facts}\nArgue the strongest case against each leg.${end}`),
  ask('News', `${facts}\nSearch for current team news, suspensions, injuries, rotation and recent form for these three matches. Give the date of each report and what it changes.${end}`, true),
  ask('Blind numbers', `Three separate soccer matches. A home side the betting market rates 89.7% to win, a home side rated 86.1%, and a road side rated 49.5%. Say whether big favorites in soccer tend to win more or less often than no-vig prices, then estimate each leg and all three together.${end}`),
  ask('Blowout risk', `${facts}\nFocus only on tail risk: draws, red cards, holiday rotation, managers in trouble. Which leg is weakest and would you swap it?${end}`),
]);
await ask('Chair', `${facts}\n\nCommittee:\n${out.join('\n\n')}\n\nYou are the chair. Check the others' math and do not treat prices with margin as fair chances. Decide BET this one, BET the safer one, BET a named swap, or PASS, give the final win chance, and the lowest unboosted price still worth taking. Value per $1 = chance x (1 + 1.3 x (decimal odds - 1)) - 1. Under 150 words.`);
