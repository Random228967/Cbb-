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
const facts = `Sunday Dec 27, 2026, about 3:45 PM ET. NFL. DraftKings 30% profit boost (winnings only), $50 max, on a 3+ leg same-game parlay at +300 or longer, Jacksonville Jaguars at Dallas Cowboys, 8:20 PM.
SAME-GAME PARLAY UNDER REVIEW. I cannot see DraftKings' combined price. The three prices multiplied give +383; the real one may be shorter.
1. Jaguars to win (DraftKings -174). Other books fair 62.8%.
2. Javonte Williams (Cowboys RB) Under 2.5 receptions (-117). Other books fair 53%, Pinnacle 55%. He has 2 or fewer in 7 of 14 games.
3. Parker Washington (Jaguars WR) Under 5.5 receptions (-153). Books fair 59%, Pinnacle 60%. He has 5 or fewer in 7 of 11 games.
Past similar games 2022-2026 (favorite wins, underdog lead back 2 or fewer catches, favorite receiver 5 or fewer): the three landed together about 8% more often than if unrelated (194 pairs, rough).
ALTERNATIVE: swap the Jaguars leg for CeeDee Lamb Under 7.5 receptions (-134, fair 56%), about +436 multiplied.
Injuries: Trevor Lawrence back from concussion; Travis Hunter (thumb) questionable; Jaguars RB LeQuint Allen out; Washington returned last week from a shoulder injury.`;
const end = ' Under 150 words. Give a win chance for each leg and for the parlay, as percentages.';
const out = await Promise.all([
  ask('Contrarian', `${facts}\nArgue the strongest case against each leg.${end}`),
  ask('News', `${facts}\nSearch for today's injury, lineup and usage news for this game, above all Javonte Williams, Parker Washington and Travis Hunter. Give the time of each report and what it changes.${end}`, true),
  ask('Blind numbers', `One NFL game, road favorite by 3, total 56.5. Leg 1: the favorite wins. Leg 2: the underdog's lead back, averaging 2.6 catches, has 2 or fewer. Leg 3: the favorite's top receiver, averaging 4.5 catches on 8 targets, has 5 or fewer. Estimate each leg and all three together.${end}`),
  ask('Blowout risk', `${facts}\nFocus only on tail risk and on how the legs help or hurt each other. Which leg is weakest and would you swap it?${end}`),
]);
await ask('Chair', `${facts}\n\nCommittee:\n${out.join('\n\n')}\n\nYou are the chair. Check the others' math and do not treat prices with margin as fair chances. Decide BET this one, BET the safer one, BET a named swap, or PASS, give the final win chance, and the lowest unboosted price still worth taking. Value per $1 = chance x (1 + 1.3 x (decimal odds - 1)) - 1. Under 150 words.`);
