// Panel of FREE AIs that does not time out (Dec 31 2026). Runs through probe.yml. ARGS="<prompt file in auto/> [n=6] [min=11] [search] [gem=2]"
// Why the old helper timed out: it waited for the whole answer, one model after another, 150 s each. This one streams, runs models side by side, stops only when a model goes quiet,
// keeps a partial answer, waits out rate limits, and moves on to the next free model until n have answered. Free models only (":free"); Gemini on its free key.
import fs from 'node:fs';
const A = (process.env.ARGS || '').trim().split(/\s+/), num = (k, d) => Number((A.find((a) => a.startsWith(k + '=')) || '').split('=')[1]) || d, prompt = fs.readFileSync(`auto/${A[0]}`, 'utf8');
const END = Date.now() + num('min', 11) * 60000, WANT = num('n', 6), QUIET = 120000, nap = (ms) => new Promise((r) => setTimeout(r, ms)), left = () => END - Date.now();
const show = (who, text, note) => console.log(`\n=== AI ${who} | ${note}\n${text}\n=== END ${who}`);
async function stream(url, headers, body, pick, who) {   // returns [text, note]
  const c = new AbortController(); let t = '', last = Date.now(), think = 0, buf = ''; const w = setInterval(() => { if (Date.now() - last > QUIET || left() < 5000) c.abort(); }, 2000);
  try {
    const r = await fetch(url, { method: 'POST', signal: c.signal, headers: { 'content-type': 'application/json', ...headers }, body: JSON.stringify(body) });
    if (!r.ok) { const e = (await r.text()).slice(0, 160).replace(/\s+/g, ' '); return ['', `HTTP ${r.status} ${e}`, r.status, Number(r.headers.get('retry-after')) || 0]; }
    const d = new TextDecoder(); for await (const ch of r.body) { last = Date.now(); buf += d.decode(ch, { stream: true }); let i; while ((i = buf.indexOf('\n')) >= 0) { const l = buf.slice(0, i).trim(); buf = buf.slice(i + 1); if (!l.startsWith('data:') || l.includes('[DONE]')) continue; try { const [x, y] = pick(JSON.parse(l.slice(5))); t += x; think += y; } catch {} } }
    return [t, `complete, ${t.length} characters`, 200];
  } catch (e) { return [t, t ? `cut off, kept ${t.length} characters` : `nothing received (${e.name}, thinking ${think})`, 0]; } finally { clearInterval(w); }
}
const jobs = [];
if (process.env.OPENROUTER_API_KEY) jobs.push((async () => {
  const all = ((await (await fetch('https://openrouter.ai/api/v1/models')).json()).data || []).filter((m) => m.id.endsWith(':free') && (m.context_length || 0) >= 16000 && !/guard|safety|embed|vision-only|lyra|audio|image/i.test(m.id));
  const big = (m) => Number((m.id.match(/(\d+)b\b/i) || [])[1] || 60), Q = all.sort((a, b) => big(b) - big(a)); console.log('free models', Q.map((m) => m.id).join(', ')); let got = 0; const tries = {};
  const worker = async () => { while (got < WANT && Q.length && left() > 60000) { const m = Q.shift(), who = m.id; tries[who] = (tries[who] || 0) + 1;
    const [t, note, st, ra] = await stream('https://openrouter.ai/api/v1/chat/completions', { authorization: `Bearer ${process.env.OPENROUTER_API_KEY}`, 'x-title': 'Deep Edge research' }, { model: who, stream: true, max_tokens: 9000, messages: [{ role: 'user', content: prompt }] }, (j) => { const d = j.choices?.[0]?.delta || {}; return [d.content || '', (d.reasoning || '').length]; }, who);
    if (t.length > 400) { got++; show(who, t, note); } else { console.log(`-- ${who}: ${note}`); if (st === 429 && tries[who] < 4) { Q.push(m); await nap(Math.min(60000, (ra || 20) * 1000)); } } } };
  await Promise.all(Array.from({ length: 5 }, worker));
})());
if (process.env.GEMINI_API_KEY) jobs.push((async () => {
  const B = 'https://generativelanguage.googleapis.com/v1beta', h = { 'x-goog-api-key': process.env.GEMINI_API_KEY }, ms = ((await (await fetch(`${B}/models?pageSize=200`, { headers: h })).json()).models || []).map((m) => m.name.replace('models/', ''));
  const fl = ms.filter((m) => /^gemini-[\d.]+-flash$/.test(m)).sort((a, b) => parseFloat(b.split('-')[1]) - parseFloat(a.split('-')[1])), L = ['gemini-pro-latest', ...fl].slice(0, num('gem', 2));
  await Promise.all(L.map(async (m) => { for (let i = 0; i < 4 && left() > 40000; i++) {
    const [t, note, st] = await stream(`${B}/models/${m}:streamGenerateContent?alt=sse`, h, { contents: [{ role: 'user', parts: [{ text: prompt }] }], generationConfig: { maxOutputTokens: 24000 }, ...(A.includes('search') ? { tools: [{ google_search: {} }] } : {}) }, (j) => [(j.candidates?.[0]?.content?.parts || []).filter((p) => !p.thought).map((p) => p.text || '').join(''), 0], m);
    if (t) return show(m, t, note); console.log(`-- ${m}: ${note}`); if (st !== 429 && st !== 503 && st !== 0) return; await nap(20000 * (i + 1)); } }));
})());
await Promise.allSettled(jobs); console.log('panel done'); process.exit(0);
