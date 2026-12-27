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
const facts = `Sunday Dec 27, 2026, about 3:25 PM ET. NFL Week 16. FanDuel 25% profit boost (winnings only), $10 max, on a 3+ leg NFL parlay at +100 or longer.
REGULAR PARLAY UNDER REVIEW, three different games, pays the straight product: +126 (about +158 boosted).
1. Tennessee Titans +11.5 at Las Vegas, 4:05 PM (FanDuel -460; main line Raiders -2.5). Other books fair 80.5%; similar past NFL games 80.2%.
2. 49ers-Chiefs Under 59.5, 4:25 PM (FanDuel -520; main total 47.5). Other books fair 82.6%; past games 82.5%.
3. Jacksonville Jaguars moneyline at Dallas, 8:20 PM (FanDuel -180; main line Jaguars -3). Other books fair 62.8%.
ALTERNATIVES: replace leg 1 with Giants-Lions Under 62.5 Monday (-560, about 82.6%, main total 50) for +119; replace leg 3 with 49ers +2.5 in place of the Under 59.5.
Injuries: Titans without WR Carnell Tate, DL John Franklin-Myers, G Chandler Zavala. Raiders without Maxx Crosby, Michael Mayer, Jeremy Chinn. 49ers without Mike Evans, Deebo Samuel, Deommodore Lenoir, Dominick Puni. Jaguars: Trevor Lawrence back from concussion, Travis Hunter (thumb) questionable. Dallas 5-9 and eliminated.`;
const end = ' Under 150 words. Give a win chance for each leg and for the parlay, as percentages.';
const out = await Promise.all([
  ask('Contrarian', `${facts}\nArgue the strongest case against each leg.${end}`),
  ask('News', `${facts}\nSearch for today's injury, rest and lineup news for these three games. Give the time of each report and what it changes.${end}`, true),
  ask('Blind numbers', `Three separate NFL games. Leg 1: a 2.5-point road underdog gets +11.5. Leg 2: Under 59.5 when the closing total is 47.5. Leg 3: a 3-point road favorite wins outright. Estimate each leg and all three together from how NFL margins and totals spread around the line.${end}`),
  ask('Blowout risk', `${facts}\nFocus only on tail risk: a blowout, a shootout, a quarterback leaving hurt, motivation. Which leg is weakest and would you swap it?${end}`),
]);
await ask('Chair', `${facts}\n\nCommittee:\n${out.join('\n\n')}\n\nYou are the chair. Check the others' math and do not treat prices with margin as fair chances. Decide BET this one, BET the safer one, BET a named swap, or PASS, give the final win chance, and the lowest unboosted price still worth taking. Value per $1 = chance x (1 + 1.25 x (decimal odds - 1)) - 1. Under 150 words.`);
