// One-off: DK 30% NBA SGP boosts Dec 26 (Gemini committee). Delete after.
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
const facts = `Dec 26, 2026, about 8:35 PM ET. NBA: Memphis Grizzlies (21-11) at LA Clippers (6-23), tip about 10:40 PM ET. Market: Grizzlies about -9.5/-10, total 222.
Out: Clippers Garland, Beal, Jordan Miller, Isaiah Jackson. Grizzlies Jerome, Post, GG Jackson, Karim Lopez, Saunders. Cameron Boozer is back from an ankle injury off the bench on about 20 minutes. Keaton Wagler had a groin/adductor listing this week.
Two DraftKings 30% profit boosts (boost applies to winnings only). Both need 3+ legs from this one game.
BET A (max $25, needs +100 or longer): Clippers +20.5 (DK -405), Under 239.5 (DK -594), Keaton Wagler Under 4.5 rebounds (DK -146). Straight product of DK prices is +145; DK may pay less for a same-game parlay.
BET B (max $50, needs +300 or longer): Clippers +15.5 (DK -224), Aaron Gordon Under 5.5 rebounds (DK -121), Keaton Wagler Under 4.5 rebounds (DK -146). Straight product is +345.
Margin-free prices at other books: +20.5 82%, +15.5 70%, Under 239.5 85%, Gordon under 54%, Wagler under 59%.
Past games (491 NBA games with closing lines, 460 for totals): underdog +10.5 points past the line covered 81%, +5.5 past covered 67%, total under close+17.5 about 83%. The first two of Bet A both hit 69% of the time.
This season: Wagler under 4.5 rebounds in 21 of 28 games, 5 of 8 when he played 26+ minutes; he now starts with Garland out. Gordon under 5.5 in 16 of 25.`;
const end = ' Under 170 words. Give a win chance for each leg and for Bet A and Bet B, as percentages.';
const out = await Promise.all([
  ask('Contrarian', `${facts}\nArgue the strongest case against each bet.${end}`),
  ask('News', `${facts}\nSearch for tonight's lineups, injuries and beat reporter posts for both teams, above all whether Wagler, Gordon and Boozer play and start. Give the time of each report and what it changes.${end}`, true),
  ask('Blind numbers', `NBA game: home underdog +10, total 222. Leg 1: home +20.5. Leg 2: Under 239.5. Leg 3: home guard Under 4.5 rebounds, -146 at one book, -165 to -172 at others (other side +123 to +134). Leg 4: home +15.5. Leg 5: home forward Under 5.5 rebounds, -121 at one book, about -140 elsewhere (other side +100 to +105). Bet A is legs 1, 2, 3. Bet B is legs 4, 5, 3.${end}`),
  ask('Blowout risk', `${facts}\nFocus only on blowout and tail risk, minutes changes, and whether the legs help or hurt each other.${end}`),
]);
await ask('Chair', `${facts}\n\nCommittee:\n${out.join('\n\n')}\n\nYou are the chair. Check the others' math and do not treat prices with margin as fair chances. For each bet decide BET or PASS, give the final win chance, and the lowest unboosted DraftKings price that is still worth taking. Value per $1 = chance x (1 + 1.3 x (decimal odds - 1)) - 1. Under 170 words.`);
