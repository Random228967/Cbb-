console.log('HAS', process.env.HAS_KEY.split(' ').filter((x) => x.endsWith('true')).join(' ') || 'none', '| length', (process.env.ODDSPAPI_KEY || '').length);
