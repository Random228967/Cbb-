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
const facts = `Sunday Dec 27, 2026, about 10:10 AM ET. NFL Week 16. DraftKings 30% profit boost (winnings only) on a 3+ leg parlay of +300 or longer. Regular parlay across three different games, so it pays the full product of the prices.
PARLAY UNDER REVIEW, all kick off 1:00 PM ET, straight product about +304 (about +395 boosted, needs 20.2% to break even):
1. Atlanta Falcons +3.5 vs Tampa Bay (DK -115). Pinnacle fair 53.4%, other books 52.8%. Similar past games 55.7%.
2. Cleveland Browns +6.5 at Baltimore (DK -179; main line Browns +3). Other books fair 65.1%. Similar past games 65.9%.
3. New England Patriots +7.5 at New York Jets (DK -258; main line Patriots +2.5). Pinnacle fair 73.4%. Similar past games 72.2%.
Swap if the price falls under +300: Browns +5.5 (DK -159, fair 60.6%), product about +323.
Known injuries: Falcons RB Bijan Robinson and WR Drake London out; Bucs RB Bucky Irving out. Patriots QB Drake Maye and RB TreVeyon Henderson out, CB Christian Gonzalez questionable. Ravens CB Nate Wiggins doubtful, S Kyle Hamilton and CB Marlon Humphrey questionable; Browns CB Tyson Campbell out.`;
const end = ' Under 170 words. Give a win chance for each leg and for the parlay, as percentages.';
const out = await Promise.all([
  ask('Contrarian', `${facts}\nArgue the strongest case against each leg.${end}`),
  ask('News', `${facts}\nSearch for this morning's injury, quarterback, weather and beat reporter news for these three games. Name each starting quarterback. Give the time of each report and what it changes.${end}`, true),
  ask('Blind numbers', `Three separate NFL games. A: home team +3 main line, bet at +3.5 for -115, sharp two-way price removes margin to about 53%. B: road team +3 main line, total 42, bet at +6.5 for -179. C: road team +2.5 main line, total 41, bet at +7.5 for -258. Estimate each cover chance from how NFL margins land around the spread.${end}`),
  ask('Blowout risk', `${facts}\nFocus only on blowout and tail risk for each underdog, turnover and backup quarterback risk, and any link between the legs.${end}`),
]);
await ask('Chair', `${facts}\n\nCommittee:\n${out.join('\n\n')}\n\nYou are the chair. Check the others' math and do not treat prices with margin as fair chances. Decide BET or PASS, give the final win chance, and the lowest unboosted price still worth taking. Value per $1 = chance x (1 + 1.3 x (decimal odds - 1)) - 1. Under 170 words.`);
