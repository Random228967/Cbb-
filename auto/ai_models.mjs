// Free "other AI" panel for the research run, through GitHub Models (uses the workflow's own GITHUB_TOKEN; no key, no bill).
// Usage via probe workflow: script=ai_models.mjs, args="list" | "test" | "<prompt file in auto/> [model=<id>] [all]"
//   all : ask every chat model in the panel (different labs) and print each answer, for independent second opinions.
import fs from 'fs';
const T = process.env.GITHUB_TOKEN;
if (!T) { console.log('AI: no GITHUB_TOKEN'); process.exit(0); }
const args = (process.env.ARGS || process.argv.slice(2).join(' ')).trim().split(/\s+/).filter(Boolean);
const H = { authorization: `Bearer ${T}`, accept: 'application/vnd.github+json', 'content-type': 'application/json', 'x-github-api-version': '2022-11-28' };
const cr = await fetch('https://models.github.ai/catalog/models', { headers: H });
const ctext = await cr.text(); let cat = []; try { cat = JSON.parse(ctext); } catch (e) {}
if (!Array.isArray(cat) || !cat.length) console.log('AI catalog HTTP', cr.status, ctext.slice(0, 300));
const FALLBACK = ['openai/gpt-4.1', 'deepseek/deepseek-r1', 'meta/llama-4-maverick-17b-128e-instruct-fp8', 'mistral-ai/mistral-medium-2505', 'xai/grok-3', 'microsoft/phi-4'];
if (!Array.isArray(cat) || !cat.length) cat = FALLBACK.map((id) => ({ id }));
const chat = (Array.isArray(cat) ? cat : []).filter((m) => (m.supported_output_modalities || ['text']).includes('text') && !/embed/i.test(m.id));
if (args[0] === 'list' || !args.length) { console.log('AI models:', chat.map((m) => m.id).join(', ') || JSON.stringify(cat).slice(0, 400)); process.exit(0); }
const prompt = args[0] === 'test' ? 'Reply with the single word OK.' : fs.readFileSync(`auto/${args[0]}`, 'utf8');
const want = (args.find((a) => a.startsWith('model=')) || '').slice(6);
const pref = [/gpt-5(?!.*mini|.*nano)/i, /gpt-4\.1$/i, /deepseek-r/i, /grok/i, /llama-4/i, /mistral-(large|medium)/i, /phi-4(?!.*mini)/i];
let models = want ? [want] : args.includes('all') ? pref.map((re) => chat.find((m) => re.test(m.id))?.id).filter(Boolean) : [pref.map((re) => chat.find((m) => re.test(m.id))?.id).find(Boolean)];
for (const model of models) {
  const r = await fetch('https://models.github.ai/inference/chat/completions', { method: 'POST', headers: H, body: JSON.stringify({ model, messages: [{ role: 'user', content: prompt }] }) });
  const t = await r.text();
  if (!r.ok) { console.log(`AI ${model}: HTTP ${r.status} ${t.slice(0, 200)}`); continue; }
  const j = JSON.parse(t);
  console.log(`AI_OUT_START model=${model} tokens=${j.usage?.prompt_tokens}/${j.usage?.completion_tokens}\n${j.choices?.[0]?.message?.content || ''}\nAI_OUT_END`);
}
