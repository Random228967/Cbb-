// One-off (Dec 23, user request): contrarian Gemini committee on tonight's DraftKings NBA 50% SGP(x) boost. Never bets.
// 1) re-prices the candidate legs (~8 Odds API credits), 2) four judges with separate jobs, 3) a chair that sees all four.
import fs from 'node:fs';
const K = process.env.GEMINI_API_KEY, O = process.env.ODDS_API_KEY, B = 'https://generativelanguage.googleapis.com/v1beta';
const cfg = JSON.parse(fs.readFileSync('auto/committee_1223.json', 'utf8')); const wait = (s) => new Promise((r) => setTimeout(r, s * 1000));
const BK = 'draftkings,fanduel,pinnacle,betmgm,williamhill_us,betrivers,fanatics,hardrockbet';
try {
  const ev = await (await fetch(`https://api.the-odds-api.com/v4/sports/basketball_nba/events?apiKey=${O}`)).json();
  for (const g of ev.filter((x) => cfg.homes.includes(x.home_team) && Date.parse(x.commence_time) < Date.now() + 10 * 3600e3)) {
    const r = await fetch(`https://api.the-odds-api.com/v4/sports/basketball_nba/events/${g.id}/odds?apiKey=${O}&markets=alternate_spreads,alternate_totals&bookmakers=${BK}&oddsFormat=american`), e = await r.json();
    const m = {}; for (const b of e.bookmakers || []) for (const k of b.markets) for (const o of k.outcomes) (m[`${o.name} ${o.point}`] ||= {})[b.key] = o.price;
    console.log('PX ' + JSON.stringify({ g: `${g.away_team} @ ${g.home_team}`, t: g.commence_time, left: r.headers.get('x-requests-remaining'), m }));
  }
} catch (e) { console.log('PXERR', e.message); }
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
