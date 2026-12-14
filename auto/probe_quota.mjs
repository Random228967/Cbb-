// One-off (Dec 14 2026): read Odds API quota headers with a free endpoint (/v4/sports costs 0). Delete after use.
const r = await fetch(`https://api.the-odds-api.com/v4/sports?apiKey=${process.env.ODDS_API_KEY}`);
console.log('QUOTA used', r.headers.get('x-requests-used'), 'remaining', r.headers.get('x-requests-remaining'), 'last', r.headers.get('x-requests-last'));
