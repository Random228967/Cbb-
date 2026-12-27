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
const facts = `Sunday Dec 27, 2026, about 12:40 PM ET. NFL, Jaguars at Cowboys, 8:20 PM ET. Jaguars about -3 (-177 to win), total 55.5.
BET UNDER REVIEW at Fanatics, max $100, one fixed price of +350 (was +290), needs 22.2% to break even. All three must happen:
1. CeeDee Lamb scores 1+ touchdown. Pinnacle yes -112 / no -112. Novig exchange yes -108 / no +106. Others yes -113 to -125.
2. Trevor Lawrence throws 2+ touchdown passes. Pinnacle over 1.5 -168 / under +133. Novig -174 / +163. DraftKings -196 / +152.
3. Parker Washington 70+ receiving yards. Over 69.5: Novig -147 / +133, DraftKings -151, FanDuel -158, Fanatics -165 (one way). Main line 77.5 to 78.5 at about even.
Past games 2022 to 2026, a quarterback, his receiver averaging 50 to 90 yards, and the opposing top receiver: all three happened 1.38 times as often as if unrelated (1,488 cases), 1.28 times when the total was 48+ (362 cases). That lift was measured at lower base rates (53%, 43%, 44%) and shrinks as the base rates rise.
This season: Lamb has a touchdown in 8 of 14 games, 4 targets last week. Lawrence has 2+ in 6 of 13, but 0, 0 and 1 in his last three; he is back from a concussion. Washington has 70+ in 5 of 11 and returned last week from a shoulder injury with 33 yards. 8 of 16 quarterbacks have thrown 2+ against Dallas.
Jaguars CB/WR Travis Hunter (thumb) is questionable. Cowboys TE Jake Ferguson is out.`;
const end = ' Under 160 words. Give a fair chance for each leg and the chance all three happen, as percentages.';
const out = await Promise.all([
  ask('Contrarian', `${facts}\nArgue the strongest case against the usual view of this bet, whichever way that is.${end}`),
  ask('News', `${facts}\nSearch for the latest injury, usage and beat reporter news on Lamb, Lawrence, Washington and Hunter. Give the time of each report and what it changes.${end}`, true),
  ask('Blind numbers', `NFL game, total 55.5, road team -3. Leg 1: home WR1 anytime touchdown, sharp book yes -112 / no -112. Leg 2: road QB over 1.5 passing touchdowns, sharp book -168 / +133, others about -190 / +150. Leg 3: road WR over 69.5 receiving yards, exchange -147 / +133, others about -155 one way. Remove the margin, then allow for realistic correlation between them.${end}`),
  ask('Game script', `${facts}\nFocus only on game script and on how much the legs help each other.${end}`),
]);
await ask('Chair', `${facts}\n\nCommittee:\n${out.join('\n\n')}\n\nYou are the chair. Check the others' math, do not treat prices with margin as fair chances, and do not apply the 1.38 lift directly to higher base rates. Decide BET or PASS at +350, give the final chance, value per $1 (chance x 4.5 - 1), and the lowest price worth taking. Under 150 words.`);
