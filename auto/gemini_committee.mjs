// One-off (Dec 24, user request): Gemini committee for the Fanatics Texans-Eagles boosts. Never bets.
import fs from 'node:fs';
const K = process.env.GEMINI_API_KEY, B = 'https://generativelanguage.googleapis.com/v1beta';
const cfg = JSON.parse(fs.readFileSync('token_committee.json', 'utf8')); const wait = (s) => new Promise((r) => setTimeout(r, s * 1000));
const ms = ((await (await fetch(`${B}/models?pageSize=200&key=${K}`)).json()).models || []).map((m) => m.name.replace('models/', ''));
const v = (m) => parseFloat(m.split('-')[1]) || 0, flash = ms.filter((m) => /^gemini-[\d.]+-flash(-preview)?$/.test(m)).sort((a, b) => v(b) - v(a)), pro = ms.filter((m) => /^gemini-[\d.]+-pro(-preview)?$/.test(m)).sort((a, b) => v(b) - v(a));
const order = [...pro.slice(0, 1), ...flash.slice(0, 3)]; console.log('MODELS', order.join(', ')); const dead = new Set();
async function ask(name, prompt, search) {
  for (const model of order) { if (dead.has(model)) continue;
    for (let i = 0; i < 2; i++) {
      const body = { contents: [{ role: 'user', parts: [{ text: prompt }] }], generationConfig: { temperature: 0.4, maxOutputTokens: 12000 } }; if (search) body.tools = [{ google_search: {} }];
      let r, t; try { r = await fetch(`${B}/models/${model}:generateContent?key=${K}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body), signal: AbortSignal.timeout(110000) }); t = await r.text(); } catch (e) { console.log('ERR', name, model, e.name); break; }
      if (r.status === 429 || r.status === 503) { console.log('BUSY', name, model, r.status); if (i) { if (r.status === 429) dead.add(model); } else await wait(12); continue; }
      if (!r.ok) { console.log('HTTP', name, model, r.status, t.slice(0, 160)); dead.add(model); break; }
      const c = JSON.parse(t).candidates?.[0], x = (c?.content?.parts || []).filter((p) => !p.thought).map((p) => p.text || '').join('').trim(); if (!x) { console.log('EMPTY', name, model, c?.finishReason); continue; }
      const s = c?.groundingMetadata?.groundingChunks || [];
      console.log(`=== ${name} | ${model} | search ${!!search} | sources ${s.length}: ${s.slice(0, 8).map((q) => q.web?.title).join(', ')}\n${x}\n=== END ${name}`); return x;
    } } console.log('NOANSWER', name); return null;
}
const all = await Promise.all(cfg.judges.map(async (j, i) => { await wait(i * 4); return [j.name, await ask(j.name, cfg.context + '\n\nYOUR JOB: ' + j.job, j.search)]; }));
await ask('CHAIR', cfg.context + '\n\nCOMMITTEE REPORTS:\n' + all.filter((x) => x[1]).map(([n, x]) => `--- ${n}\n${x}`).join('\n') + '\n\nYOUR JOB: ' + cfg.chair, false);
const an=await (await fetch(`https://api.actionnetwork.com/web/v2/scoreboard/nba?period=game&bookIds=69&date=20261228`,{headers:{'user-agent':'Mozilla/5.0'}})).json();
for(const g of an.games)console.log('AN',g.id,JSON.stringify(g.markets?.['69']?.event?.moneyline||g.markets));
