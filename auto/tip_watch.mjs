// NBA TIP WATCH (user request, Dec 25 2026: set the props scan by the day's real game times). Reads today's NBA tips from ESPN (free), again every 10 minutes, so a moved game is picked up,
// and starts the props job (fp-tab.yml) for each group of games: about 60 minutes before tip a full props re-scan of those games (auto/tip_scan.mjs; once the day's limit is reached, only the props already held), and about 12 minutes before tip a free Pinnacle closing price.
// Changes no rule, edge, stake or credit cap: the props job keeps its own daily limits and the 3,000 floor. NEVER places a bet. Each start is named after its tip time, so it runs once per group; a cancelled or failed one is tried once more.
import { execFileSync } from 'node:child_process';
const MIN = 60e3, env = process.env, GROUP = 10, BET = [60, 20], CLOSE = [12, 3];
export function waves(tips) {   // tips (ms) -> first tip of each group; games within 10 minutes of the first share a check
  const o = []; for (const t of [...new Set(tips)].sort((a, b) => a - b)) if (!o.length || t - o[o.length - 1] > GROUP * MIN) o.push(t); return o;
}
export function due(tips, runs, now) {   // runs = [{title, conclusion}] -> starts to make now
  const o = []; for (const w of waves(tips)) for (const [mode, [a, b]] of [['scan', BET], ['close', CLOSE]]) {
    const left = (w - now) / MIN; if (left > a || left < b) continue; const key = `${mode} ${new Date(w).toISOString().slice(0, 16)}Z`, mine = runs.filter((r) => String(r.title).endsWith(key));
    if (mine.length >= 2 || mine.some((r) => !['cancelled', 'failure', 'timed_out', 'startup_failure'].includes(r.conclusion))) continue; o.push({ mode, key });
  } return o;
}
const day = (t) => new Date(t).toLocaleDateString('en-CA', { timeZone: 'America/New_York' }).replace(/-/g, '');
async function tipsNow(now) {
  const o = []; for (const d of new Set([day(now), day(now + 6 * 3600e3)])) { const r = await fetch(`https://site.api.espn.com/apis/site/v2/sports/basketball/nba/scoreboard?dates=${d}`, { signal: AbortSignal.timeout(20000) }); if (!r.ok) throw new Error('ESPN HTTP ' + r.status); for (const e of (await r.json()).events || []) if (e.status?.type?.state === 'pre' && !/POSTPON|CANCEL/.test(e.status.type.name || '')) o.push(Date.parse(e.date)); }
  return o.filter(Number.isFinite);
}
const gh = (...a) => execFileSync('gh', a, { encoding: 'utf8', timeout: 40000 });
const runsNow = () => JSON.parse(gh('api', `repos/${env.GITHUB_REPOSITORY}/actions/workflows/fp-tab.yml/runs?event=workflow_dispatch&per_page=40`)).workflow_runs.map((r) => ({ title: r.display_title, conclusion: r.conclusion }));
async function main(minutes) {
  const end = Date.now() + minutes * MIN; let tips = [], read = 0;
  for (;;) {
    const now = Date.now();
    if (now - read > 10 * MIN) try { const t = await tipsNow(now); if (String(t) !== String(tips) || !read) console.log('tips ET:', waves(t).map((x) => new Date(x).toLocaleTimeString('en-US', { timeZone: 'America/New_York', hour: 'numeric', minute: '2-digit' })).join(', ') || 'none'); tips = t; read = now; } catch (e) { console.log('tips not read, keeping the last list:', e.message); }
    try { if (due(tips, [], now).length) for (const x of due(tips, runsNow(), now)) { gh('workflow', 'run', 'fp-tab.yml', '--repo', env.GITHUB_REPOSITORY, '--ref', 'main', '-f', `mode=${x.mode}`, '-f', `tip=${x.key}`); console.log(new Date(now).toISOString(), 'started', x.key); await new Promise((z) => setTimeout(z, 8000)); } } catch (e) { console.log('::warning::start failed', String(e.stderr || e.message).slice(0, 200)); }
    if (Date.now() + MIN >= end) break; await new Promise((z) => setTimeout(z, MIN));
  }
}
if (!env.TEST && /tip_watch\.mjs$/.test(process.argv[1] || '')) await main(Number(process.argv[2]) || 1);
