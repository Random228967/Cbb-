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
const facts = `Sunday Dec 27, 2026, about 3:40 PM ET. NFL. FanDuel 25% profit boost (winnings only), $10 max, on a 3+ leg same-game parlay at +100 or longer, Jacksonville Jaguars at Dallas Cowboys, 8:20 PM.
SAME-GAME PARLAY UNDER REVIEW. I cannot see FanDuel's combined price. The three prices multiplied give +142; they help each other a little, so FanDuel will show less.
1. Jaguars to win (FanDuel -180). Other books fair 62.8%. Main line Jaguars -3, total 56.5.
2. Cowboys team total Under 34.5 (-500). Books fair 81.8%; similar past NFL games 77%.
3. Jaguars team total Under 36.5 (-340). Books fair 75.7%; past games 75.5%.
Joint chance from 428 similar past games (favorite by 1.5 to 4.5, total 49+), scores shifted to a 56.5 total: 39% as is, 43% after matching each leg to today's market, 41% using the lower leg numbers.
Injuries: Trevor Lawrence back from concussion, Travis Hunter (thumb) questionable, Jaguars RB LeQuint Allen out. Dallas is 5-9 and eliminated; Caleb Downs, Quinnen Williams and Cobie Durant practiced fully.`;
const end = ' Under 150 words. Give a win chance for each leg and for the parlay, as percentages.';
const out = await Promise.all([
  ask('Contrarian', `${facts}\nArgue the strongest case against each leg.${end}`),
  ask('News', `${facts}\nSearch for today's injury, lineup and weather news for this game. Give the time of each report and what it changes.${end}`, true),
  ask('Blind numbers', `One NFL game. The road team is a 3-point favorite, total 56.5. Estimate the chance all three happen: favorite wins, underdog scores 34 or fewer, favorite scores 36 or fewer.${end}`),
  ask('Blowout risk', `${facts}\nFocus only on tail risk and on how the three legs help or hurt each other. Which leg is weakest and would you swap it?${end}`),
]);
await ask('Chair', `${facts}\n\nCommittee:\n${out.join('\n\n')}\n\nYou are the chair. Check the others' math and do not treat prices with margin as fair chances. Decide BET this one, BET the safer one, BET a named swap, or PASS, give the final win chance, and the lowest unboosted price still worth taking. Value per $1 = chance x (1 + 1.25 x (decimal odds - 1)) - 1. Under 150 words.`);
