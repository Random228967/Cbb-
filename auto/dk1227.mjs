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
const facts = `Sunday Dec 27, 2026, about 11:45 AM ET, after the early inactives. NFL Week 16. DraftKings 30% profit boost (winnings only) on a 3+ leg parlay of +300 or longer. Regular parlay across four different games, so it pays the full product of the prices.
PARLAY UNDER REVIEW, product about +313 (about +407 boosted, needs 19.7% to break even):
1. Cleveland Browns +8.5 at Baltimore, 1:00 PM (DK -249; main line Browns +3, total 42.5). Other books fair 73.0%. Similar past games 73.7%.
2. New England Patriots +7.5 at New York Jets, 1:00 PM (DK -251; main line Patriots +2.5, total 41). Pinnacle fair 72.6%. Past games 72.2%.
3. Tennessee Titans +8.5 at Las Vegas, 4:05 PM (DK -290; main line Titans +3, total 51.5). Other books fair 73.7%. Past games 73.7%.
4. Jacksonville Jaguars to win at Dallas, 8:20 PM (DK -177). Pinnacle fair 62.9%.
Confirmed quarterbacks: Browns Shedeur Sanders, Ravens Jacoby Brissett (Lamar Jackson and Deshaun Watson are both on injured reserve), Patriots Tommy DeVito (chest, expected to start), Jets Geno Smith, Titans Cam Ward, Raiders Fernando Mendoza, Jaguars Trevor Lawrence (cleared from concussion), Cowboys Dak Prescott.
Out: Browns CB Campbell, DT Hall. Ravens CB Wiggins, S Hawkins, LB Green. Patriots QB Maye, RB Henderson. Titans WR Tate. Raiders TE Mayer.`;
const end = ' Under 150 words. Give a win chance for each leg and for the parlay, as percentages.';
const out = await Promise.all([
  ask('Contrarian', `${facts}\nArgue the strongest case against each leg.${end}`),
  ask('News', `${facts}\nSearch for news from the last two hours on these four games: official inactives, quarterbacks, weather. Give the time of each report and what it changes.${end}`, true),
  ask('Blind numbers', `Four separate NFL games. A: road team +3 main line, total 42.5, bet at +8.5. B: road team +2.5 main line, total 41, bet at +7.5. C: road team +3 main line, total 51.5, bet at +8.5. D: road favorite to win, -177 at one book, +149 the other side. Estimate each chance from how NFL margins land around the spread, and all four together.${end}`),
  ask('Blowout risk', `${facts}\nFocus only on blowout and tail risk for each leg, and any link between the legs.${end}`),
]);
await ask('Chair', `${facts}\n\nCommittee:\n${out.join('\n\n')}\n\nYou are the chair. Check the others' math and do not treat prices with margin as fair chances. Decide BET or PASS, give the final win chance, and the lowest unboosted price still worth taking. Value per $1 = chance x (1 + 1.3 x (decimal odds - 1)) - 1. Under 150 words.`);
