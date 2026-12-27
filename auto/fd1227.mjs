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
const facts = `Sunday Dec 27, 2026, about 4:25 PM ET. NBA. FanDuel 30% profit boost (winnings only), $10 max, on a 3+ leg parlay at +100 or longer.
REGULAR PARLAY UNDER REVIEW, three different games, pays the straight product: +166 (about +216 boosted).
1. Utah Jazz +4.5 at Sacramento, 6:10 PM (FanDuel -205; main line Jazz -2.5). Other books fair 69.5%; NBA margin curve 68.6%.
2. San Antonio Spurs +5.5 at home to Atlanta, 7:10 PM (FanDuel -335; main line Spurs -5.5). Other books fair 77.7%; margin curve 77.6%.
3. Los Angeles Lakers +6.5 at home to Memphis, 9:10 PM (FanDuel -265; main line Lakers -2.5). Other books fair 73.6%; margin curve 73.3%.
ALTERNATIVES: safer = Jazz +6.5, Spurs +5.5, Lakers +6.5 at +146, about 41.7%. Swaps from other games: Timberwolves +10.5 at Golden State (-390, about 79.5%), Pistons +5.5 at home to Portland (-215, about 68.6%).
Injuries: Jazz without Nurkic, Peterson, Josh Green, second night of a back-to-back after a home loss to Indiana; Markkanen played 37 minutes Saturday and is not listed. Kings without Keegan Murray, Simmons, Leaky Black. Spurs without Wembanyama, Fox, Keldon Johnson. Hawks without Jalen Johnson, McCollum, Wiggins, Gueye, Newell, Kispert, on a back-to-back. Lakers Doncic doubtful, Carr questionable. Grizzlies without Jerome and GG Jackson, on a back-to-back after a blowout win in Los Angeles.`;
const end = ' Under 150 words. Give a win chance for each leg and for the parlay, as percentages.';
const out = await Promise.all([
  ask('Contrarian', `${facts}\nArgue the strongest case against each leg.${end}`),
  ask('News', `${facts}\nSearch for today's injury, rest and lineup news for these three games. Give the time of each report and what it changes.${end}`, true),
  ask('Blind numbers', `Three separate NBA games. Leg 1: a 2.5-point favorite gets +4.5. Leg 2: a 5.5-point favorite gets +5.5. Leg 3: a 2.5-point favorite gets +6.5. NBA margins miss the spread with a standard deviation near 14.5. Estimate each leg and all three together.${end}`),
  ask('Blowout risk', `${facts}\nFocus only on tail risk: a star scratched late, back-to-back fatigue, a favorite collapsing. Which leg is weakest and would you swap it?${end}`),
]);
await ask('Chair', `${facts}\n\nCommittee:\n${out.join('\n\n')}\n\nYou are the chair. Check the others' math and do not treat prices with margin as fair chances. Decide BET this one, BET the safer one, BET a named swap, or PASS, give the final win chance, and the lowest unboosted price still worth taking. Value per $1 = chance x (1 + 1.3 x (decimal odds - 1)) - 1. Under 150 words.`);
