// "Other AI" panel for the research run via OpenRouter FREE models only (models whose id ends in ":free"; no charges).
// Needs repo secret OPENROUTER_API_KEY (free account). Without it, prints a note and exits.
// Usage via probe workflow: script=ai_models.mjs, args="list" | "test" | "<prompt file in auto/> [model=<id>] [all]"
//   all : ask up to 4 free models from different labs, for independent second opinions.
import fs from 'fs';
const K = process.env.OPENROUTER_API_KEY;
if (!K) { console.log('AI: no OPENROUTER_API_KEY secret yet; other-AI panel unavailable (Gemini still works).'); process.exit(0); }
const args = (process.env.ARGS || process.argv.slice(2).join(' ')).trim().split(/\s+/).filter(Boolean);
const list = ((await (await fetch('https://openrouter.ai/api/v1/models')).json()).data || []).filter((m) => m.id.endsWith(':free'));
if (args[0] === 'list' || !args.length) { console.log('AI free models:', list.map((m) => m.id).join(', ')); process.exit(0); }
const prompt = args[0] === 'test' ? 'Reply with the single word OK.' : fs.readFileSync(`auto/${args[0]}`, 'utf8');
const want = (args.find((a) => a.startsWith('model=')) || '').slice(6);
// strongest free models first, one per lab (free lineup changes often; anything else ':free' is the fallback)
const PREF = [/nemotron-3-ultra/, /gemma-4-31b/, /^meta\//, /deepseek/, /qwen/, /mistral/, /nemotron-3.5-super/, /gemma-4/];
const byLab = []; for (const re of PREF) { const m = list.find((x) => re.test(x.id) && !byLab.some((y) => y.split('/')[0] === x.id.split('/')[0])); if (m) byLab.push(m.id); }
for (const m of list) if (!byLab.includes(m.id) && !byLab.some((y) => y.split('/')[0] === m.id.split('/')[0])) byLab.push(m.id);
const models = want ? [want.endsWith(':free') ? want : want + ':free'] : args.includes('all') ? byLab.slice(0, Number((args.find((a) => a.startsWith('n=')) || 'n=4').slice(2)))   // Dec 20: 'n=8' tries more labs when the top ones are rate-limited
   : byLab.slice(0, 1);
for (const model of models) {
  let r, t;
  for (let i = 0; i < 2; i++) {
  try { r = await fetch('https://openrouter.ai/api/v1/chat/completions', { signal: AbortSignal.timeout(150000), method: 'POST', headers: { authorization: `Bearer ${K}`, 'content-type': 'application/json', 'x-title': 'Deep Edge research' }, body: JSON.stringify({ model, messages: [{ role: 'user', content: prompt }] }) });
  t = await r.text(); } catch (e) { console.log(`AI ${model}: no reply in 150 s (${e.name}); skipping`); r = null; break; } if (r.status !== 429) break; await new Promise((z) => setTimeout(z, 15000)); }
  if (!r) continue;
  if (!r.ok) { console.log(`AI ${model}: HTTP ${r.status} ${t.slice(0, 200)}${r.status === 429 ? ' (free limit; skip for today)' : ''}`); continue; }
  let j = {}; try { j = JSON.parse(t); } catch (e) { console.log('AI bad reply', t.slice(0, 200)); continue; }
  console.log(`AI_OUT_START model=${model}\n${j.choices?.[0]?.message?.content || ''}\nAI_OUT_END`);
}
