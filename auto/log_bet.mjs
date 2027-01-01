// ONE-TAP BET LOGGER, the saver (user request, Dec 27 2026). Run by log-bet.yml when his iPhone Shortcut sends the text of a sportsbook screen. Never places a bet, costs no credits.
// The text is read from GitHub's event file, never from an environment variable or argument, because those are printed in public job logs.
import fs from 'node:fs'; import { execFileSync } from 'node:child_process';
import { readScreen, merge, fillGame } from './bet_text.mjs'; import { readPromos, mergePromos } from './promo_text.mjs'; import { isLocked } from './lock.mjs'; import { pushSend } from './push_lib.mjs';
const env = process.env, g = (...a) => execFileSync('git', a, { encoding: 'utf8', maxBuffer: 1 << 28 }), J = (f, d) => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch (e) { if (fs.existsSync(f)) throw e; return d; } };
const say = async (body) => { const N = J('auto/notify.json', {}); console.log(body); if (!env.DRY) console.log(await pushSend({ title: N.title || 'Message', body, url: N.app_url })); };
const wait = (ms) => new Promise((r) => setTimeout(r, ms)), text = String(JSON.parse(fs.readFileSync(env.GITHUB_EVENT_PATH, 'utf8')).inputs?.text || '').slice(0, 60000);
if (!isLocked(g('cat-file', 'blob', 'HEAD:real_bets.json'))) { console.log('::error::Your bet file is not locked, so nothing was saved.'); process.exit(1); }   // bet screens never go into a readable file
// A promos page instead of a bet (user yes, Jan 1 2027): its boosts go to bonus_inbox.json, which the Bonuses tab matches with the best bet. The text is kept so a chat can teach the reader each book's layout.
const PR = readPromos(text);
if (PR) {
  let ok = false, add = 0, n = 0; console.log(JSON.stringify(PR, null, 1));
  for (let i = 0; i < 10 && !ok; i++) {
    if (i) await wait(1000 + Math.random() * 4000); g('fetch', '-q', 'origin', 'main'); g('reset', '-q', '--hard', 'origin/main');
    const at = new Date().toISOString(), m = mergePromos(J('bonus_inbox.json', {}), PR, new Date().toLocaleDateString('en-CA', { timeZone: 'America/New_York' }), at); add = m.added; n = m.P.offers.length;
    m.P.screens = [...(m.P.screens || []), { at, book: PR.book, text: text.slice(0, 8000) }].slice(-12); fs.writeFileSync('bonus_inbox.json', JSON.stringify(m.P, null, 1)); g('add', '--', 'bonus_inbox.json');
    if (!isLocked(g('cat-file', 'blob', ':bonus_inbox.json'))) throw new Error('would be saved unlocked, stopped');
    g('commit', '-q', '-m', 'Bet logger'); try { g('push', '-q', 'origin', 'HEAD:main'); ok = true; } catch (e) { console.log('busy, trying again'); }
  }
  await say(!ok ? 'Bonuses NOT saved. Please tap again.' : `${add} new bonus${add === 1 ? '' : 'es'} read${PR.book ? ` from ${PR.book}` : ', but not which sportsbook'}. Open Bonuses for the best bet.`);
  process.exit(ok ? 0 : 1);
}
const S = readScreen(text); let did = null, saved = false; console.log(JSON.stringify(S, null, 1));
for (let i = 0; i < 10 && !saved; i++) {
  if (i) await wait(1000 + Math.random() * 4000); g('fetch', '-q', 'origin', 'main'); g('reset', '-q', '--hard', 'origin/main');
  const R = J('real_bets.json', null), I = J('bet_inbox.json', { note: 'Bet screens the one-tap logger could not read. A chat fixes these by hand and sets done: true.', items: [] }); if (!R || !Array.isArray(R.bets)) throw new Error('real_bets.json did not open');
  const checks = J('bet_checks.json', {}).checks; did = merge(R, S.bets.map((b) => fillGame(b, checks)));
  if (did.added.length || did.settled.length) { R.updated = new Date().toLocaleDateString('en-CA', { timeZone: 'America/New_York' }); fs.writeFileSync('real_bets.json', JSON.stringify(R, null, 1)); }
  if (S.unread.length || !S.bets.length || did.unsure.length) { I.items = [...I.items, { at: new Date().toISOString(), run: env.GITHUB_RUN_ID || null, why: S.unread.map((u) => u.why.join(', ')).join(' / ') || (did.unsure.length ? 'lost bet that was never logged' : '') || 'no bet found', text }].slice(-30); fs.writeFileSync('bet_inbox.json', JSON.stringify(I, null, 1)); }
  g('add', '-A', '--', 'real_bets.json', ...(fs.existsSync('bet_inbox.json') ? ['bet_inbox.json'] : [])); try { g('diff', '--cached', '--quiet'); saved = true; break; } catch (e) { /* something to save */ }
  for (const f of ['real_bets.json', 'bet_inbox.json']) if (fs.existsSync(f) && !isLocked(g('cat-file', 'blob', `:${f}`))) throw new Error('would be saved unlocked, stopped');
  g('commit', '-q', '-m', 'Bet logger'); try { g('push', '-q', 'origin', 'HEAD:main'); saved = true; } catch (e) { console.log('busy, trying again'); }
}
const n = (k, w) => `${k} ${w}${k === 1 ? '' : 's'}`, parts = [did?.added.length && `${n(did.added.length, 'bet')} logged`, did?.settled.length && `${n(did.settled.length, 'result')} filled in`, saved && did && !did.added.length && !did.settled.length && did.known.length && 'Already logged', (S.unread.length + (did?.unsure.length || 0)) && `${n(S.unread.length + did.unsure.length, 'bet')} not logged, ask Claude to check`].filter(Boolean);
if (!saved) { await say('Bet NOT logged. Please tap again.'); process.exitCode = 1; } else if (!S.bets.length) await say('Could not read a bet on that screen. Open it under My Bets and tap again.'); else await say(parts.join(', ') + '.');
