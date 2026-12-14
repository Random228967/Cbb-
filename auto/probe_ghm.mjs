const T = process.env.GITHUB_TOKEN;
const H = { authorization: `Bearer ${T}`, accept: 'application/vnd.github+json', 'content-type': 'application/json', 'x-github-api-version': '2022-11-28' };
for (const u of ['https://models.github.ai/catalog/models']) { const r = await fetch(u, { headers: H }); const t = await r.text(); console.log('CAT', r.status, r.headers.get('content-type'), t.length, t.slice(0, 300)); }
const r = await fetch('https://models.github.ai/inference/chat/completions', { method: 'POST', headers: H, body: JSON.stringify({ model: 'openai/gpt-4.1', messages: [{ role: 'user', content: 'Say hello in 3 words.' }] }) });
const t = await r.text(); console.log('INF', r.status, r.headers.get('content-type'), t.slice(0, 500));
