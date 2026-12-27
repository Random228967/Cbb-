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
const facts = `Sunday Dec 27, 2026, about 3:45 PM ET. NBA. DraftKings 20% profit boost (winnings only), $100 max, on a 2+ leg same-game parlay at +400 or longer, any NBA game tonight.
SAME-GAME PARLAY UNDER REVIEW, 76ers at Clippers, 9:10 PM. I cannot see DraftKings' combined price. The two prices multiplied give +453; the real one may be shorter.
1. 76ers -9.5 (DraftKings -107). Other books fair 50%.
2. Over 228.5 (+186; main total 221.5). Other books fair 33.5%; NBA totals curve 35%.
In 491 past NBA games, favorite covering and going over by 7+ landed together about 7% more often than if unrelated.
ALTERNATIVE: Timberwolves -6.5 (+195, 32.3%) with Under 232.5 (-137, 56%) at Golden State, +410 multiplied.
Injuries: Embiid doubtful; Clippers on a back-to-back after losing by 22, Garland (ankle) uncertain, Beal and Jordan Miller out.`;
const end = ' Under 150 words. Give a win chance for each leg and for the parlay, as percentages.';
const out = await Promise.all([
  ask('Contrarian', `${facts}\nArgue the strongest case against each leg.${end}`),
  ask('News', `${facts}\nSearch for today's injury, rest and lineup news for this game. Give the time of each report and what it changes.${end}`, true),
  ask('Blind numbers', `One NBA game, road favorite by 9.5, total 221.5. Leg 1: the favorite covers 9.5. Leg 2: the total goes over 228.5. NBA totals miss the line with a standard deviation near 18. Estimate each leg and both together.${end}`),
  ask('Blowout risk', `${facts}\nFocus only on tail risk, pace in a blowout, back-to-back fatigue, and whether the two legs help or hurt each other. Would you swap it?${end}`),
]);
await ask('Chair', `${facts}\n\nCommittee:\n${out.join('\n\n')}\n\nYou are the chair. Check the others' math and do not treat prices with margin as fair chances. Decide BET this one, BET the safer one, BET a named swap, or PASS, give the final win chance, and the lowest unboosted price still worth taking. Value per $1 = chance x (1 + 1.2 x (decimal odds - 1)) - 1. Under 150 words.`);
