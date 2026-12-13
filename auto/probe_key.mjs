const r = await fetch('https://api.the-odds-api.com/v4/sports/?apiKey=' + process.env.ODDS_API_KEY);
console.log('KEYCHK status', r.status, 'remaining', r.headers.get('x-requests-remaining'), 'used', r.headers.get('x-requests-used'));
