// Dec 22 2026 (user: "No more credits for now"): one switch for ALL paid Odds API use. auto/notify.json "odds_api": "off" -> jobs run without a key, so no
// credits are spent. Free feeds, logging and grading keep going. Set it to "on" (only when the user says so) to resume. If the file can't be read, stay off.
import fs from 'node:fs';
export const oddsOff = (() => { try { return JSON.parse(fs.readFileSync('auto/notify.json', 'utf8')).odds_api === 'off'; } catch (e) { return true; } })();
export const ODDS_API_KEY = oddsOff ? '' : (process.env.ODDS_API_KEY || '');
