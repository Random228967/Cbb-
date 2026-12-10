const r = await fetch('https://ntfy.sh/cbb-edge-2d325fdac05ec53c', { method: 'POST', body: 'Test: alerts are working. Nothing to bet.', headers: { Title: 'Message', Priority: 'default', Click: 'https://random228967.github.io/Cbb-/' } });
console.log('PG sent', r.status);
