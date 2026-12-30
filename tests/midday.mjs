// Test helper: pretend it is 1 PM ET today, so the scanner's quiet hours don't change a test's answer. Use as the first --import.
const D = Date, d = new D(), off = D.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate(), 18) - d.getTime();
globalThis.Date = class extends D { constructor(...a) { if (a.length) super(...a); else super(D.now() + off); } static now() { return D.now() + off; } };
