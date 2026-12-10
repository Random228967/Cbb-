const t = await (await fetch('https://ntfy.sh/cbb-edge-2d325fdac05ec53c/json?poll=1&since=3h')).text();
for (const l of t.split('\n').filter(Boolean)) { const m = JSON.parse(l); console.log('MSG', new Date(m.time * 1000).toISOString(), m.title, '|', m.message, '|', m.click); }
console.log('MSG done');
