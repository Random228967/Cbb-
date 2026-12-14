const T = process.env.GITHUB_TOKEN;
const H = { authorization: `Bearer ${T}`, 'content-type': 'application/json' };
for (const [u, m] of [['https://models.inference.ai.azure.com/chat/completions', 'gpt-4o'], ['https://models.github.ai/inference/chat/completions', 'openai/gpt-4o-mini']]) {
  const r = await fetch(u, { method: 'POST', headers: H, body: JSON.stringify({ model: m, messages: [{ role: 'user', content: 'Say hello in 3 words.' }] }) });
  const t = await r.text(); console.log('INF', u, r.status, r.headers.get('content-type'), t.slice(0, 300));
}
const r = await fetch('https://openrouter.ai/api/v1/models'); const t = await r.text(); console.log('OR', r.status, t.length);
