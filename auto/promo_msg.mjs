import { pushSend } from './push_lib.mjs';
console.log('PUSH', JSON.stringify(await pushSend({ title: 'Message', body: process.env.ARGS === 'late' ? 'Two for tonight are up. Tap to see them.' : 'One for tonight is up. Best before 7:05 PM. Tap to see it.' })));
