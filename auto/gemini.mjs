// Gemini helper for the daily research run (free tier only; the user set this up Dec 13).
// Usage (through the probe workflow, which holds GEMINI_API_KEY):  script=gemini.mjs, args="<prompt file in auto/> [search] [model=<id>]"
//   search   : turn on Google Search grounding (fresh news, injuries, lineups) and print the sources used
//   model=…  : force a model; otherwise the best available Flash model is picked (free tier friendly)
// Also: args="list" prints the models this key can use; args="test" runs a tiny check.
// Rules: at most ~20 calls a day from the research run. Gemini output is a second opinion / research lead, never a bet signal on its own.
import fs from 'fs';
const K = process.env.GEMINI_API_KEY;
if (!K) { console.log('GEMINI: no GEMINI_API_KEY secret in this workflow'); process.exit(0); }
const args = (process.env.ARGS || process.argv.slice(2).join(' ')).trim().split(/\s+/).filter(Boolean);
const B = 'https://generativelanguage.googleapis.com/v1beta';
async function models() {
  const r = await fetch(`${B}/models?pageSize=200&key=${K}`);
  if (!r.ok) { console.log('GEMINI: model list HTTP', r.status, (await r.text()).slice(0, 300)); process.exit(0); }
  return ((await r.json()).models || []).filter((m) => (m.supportedGenerationMethods || []).includes('generateContent')).map((m) => m.name.replace('models/', ''));
}
const ms = await models();
if (args[0] === 'list') { console.log('GEMINI models:', ms.join(', ')); process.exit(0); }
const pickFlash = () => ms.filter((m) => /^gemini-[\d.]+-flash(-preview)?(-\d+)?$/.test(m) && !/lite|image|tts|live|audio/.test(m)).sort((a, b) => parseFloat(b.split('-')[1]) - parseFloat(a.split('-')[1]))[0] || ms.find((m) => /flash/.test(m));
const model = (args.find((a) => a.startsWith('model=')) || '').slice(6) || pickFlash();
const search = args.includes('search');
const prompt = args[0] === 'test' ? 'Reply with the single word OK.' : fs.readFileSync(`auto/${args[0]}`, 'utf8');
const body = { contents: [{ role: 'user', parts: [{ text: prompt }] }], generationConfig: { temperature: 0.3, maxOutputTokens: 8192 } };
if (search) body.tools = [{ google_search: {} }];
for (let i = 0; i < 3; i++) {
  const r = await fetch(`${B}/models/${model}:generateContent?key=${K}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
  const t = await r.text();
  if (r.status === 429 || r.status === 503) { console.log(`GEMINI: ${r.status} (free-tier limit or busy), retry ${i + 1}`); await new Promise((s) => setTimeout(s, 20000 * (i + 1))); continue; }
  if (!r.ok) { console.log('GEMINI: HTTP', r.status, t.slice(0, 500)); process.exit(0); }
  const j = JSON.parse(t), c = j.candidates?.[0];
  console.log(`GEMINI model=${model} search=${search} tokens in/out=${j.usageMetadata?.promptTokenCount}/${j.usageMetadata?.candidatesTokenCount}`);
  console.log('GEMINI_OUT_START\n' + (c?.content?.parts || []).map((p) => p.text || '').join('') + '\nGEMINI_OUT_END');
  const src = c?.groundingMetadata?.groundingChunks || [];
  if (src.length) console.log('GEMINI sources:\n' + src.map((s) => ` - ${s.web?.title || ''} ${s.web?.uri || ''}`).join('\n'));
  process.exit(0);
}
console.log('GEMINI: gave up after 3 tries (rate-limited). Skip Gemini today.');
