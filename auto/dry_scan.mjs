// Diagnostic wrapper: one full dry pass (no writes, no alerts) with debug output. Run via probe.yml.
process.env.DRY_RUN = '1'; process.env.DEBUG = '1'; process.env.FULL = '1';
await import('./ev_scan.mjs');
