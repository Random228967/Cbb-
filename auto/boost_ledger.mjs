// Test-only ledger for DraftKings boost / bonus parlay picks (bonus_today.json).
// Records every pick the first time it appears, at the price shown then. Never bets.
// Usage: node auto/boost_ledger.mjs [file.json ...]   (default: bonus_today.json)
// Fields: status PENDING until graded; placed = null until the user says (he marks it in the app).
import fs from 'fs';
const LEDGER = 'boost_ledger.json';
const files = process.argv.slice(2).length ? process.argv.slice(2) : ['bonus_today.json'];
const led = fs.existsSync(LEDGER) ? JSON.parse(fs.readFileSync(LEDGER, 'utf8')) : { picks: [] };
const seen = new Set(led.picks.map((p) => p.key));
let added = 0;
for (const f of files) {
  if (!fs.existsSync(f)) continue;
  const d = JSON.parse(fs.readFileSync(f, 'utf8'));
  for (const t of d.tokens || []) {
    const legs = (t.legs || []).map((l) => ({ text: l.text, price: l.price, link: l.link || null }));
    if (!legs.length) continue;
    const key = [d.day, t.id, ...legs.map((l) => l.text)].join('|');
    if (seen.has(key)) continue;
    seen.add(key);
    led.picks.push({
      key, day: d.day, token: t.id, title: t.title || '', rule: t.rule || '', boost: t.id.split('-')[1] || '',
      legs, recorded_from: f, recorded_at: new Date().toISOString(),
      status: 'PENDING', placed: null, result: null, close: null,
    });
    added++;
  }
}
fs.writeFileSync(LEDGER, JSON.stringify(led, null, 1));
console.log(`boost ledger: +${added} picks, ${led.picks.length} total`);
