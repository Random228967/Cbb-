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
const facts = `Sunday Dec 27, 2026, about 1:50 PM ET. NBA. DraftKings 30% profit boost (winnings only), $25 max, on a 3+ leg same-game parlay or SGPx at +100 or longer.
SGPx UNDER REVIEW. Straight product about +128 (about +166 boosted). DraftKings may pay less because two legs share a game.
1. Indiana Pacers +21.5 at Denver, 8:10 PM (DK -374; main line +10.5). Other books fair 79.1%; past NBA margins suggest 77.6%.
2. Same game Under 250.5 (DK -548; main total 233.5). Books fair 84.7%; past totals suggest 82.7%.
3. 76ers at Clippers Over 214.5, 9:10 PM (DK -193; main total 221.5). Books fair 65.1%; past totals 65%.
Injuries: Pacers without Haliburton, Sheppard, Quenton Jackson and playing the second night of a back-to-back after winning at Utah. Nuggets without DeRozan, Brazile, Spencer Jones; Hachimura doubtful; Jokic and Murray playing. 76ers Embiid doubtful. Clippers on a back-to-back after a 22-point loss, Garland (ankle) uncertain, Beal and Miller out.`;
const end = ' Under 150 words. Give a win chance for each leg and for the parlay, as percentages.';
const out = await Promise.all([
  ask('Contrarian', `${facts}\nArgue the strongest case against each leg.${end}`),
  ask('News', `${facts}\nSearch for today's injury, rest and lineup news for these two games. Give the time of each report and what it changes.${end}`, true),
  ask('Blind numbers', `Two NBA games. Game 1: road team +10.5, total 233.5; legs are road team +21.5 and Under 250.5. Game 2: total 221.5; leg is Over 214.5. NBA margins miss the spread with a standard deviation near 14.5 and totals near 18. Estimate each leg and all three together.${end}`),
  ask('Blowout risk', `${facts}\nFocus only on blowout, pace, overtime and back-to-back risk, and whether legs 1 and 2 help or hurt each other.${end}`),
]);
await ask('Chair', `${facts}\n\nCommittee:\n${out.join('\n\n')}\n\nYou are the chair. Check the others' math and do not treat prices with margin as fair chances. Decide BET or PASS, give the final win chance, and the lowest unboosted price still worth taking. Value per $1 = chance x (1 + 1.3 x (decimal odds - 1)) - 1. Under 150 words.`);
