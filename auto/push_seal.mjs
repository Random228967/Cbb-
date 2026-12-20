// Seals the phone's subscription (from env ARGS JSON, may hold one or an array) into auto/push_sub.json. Prints the sealed text to the log.
import { seal } from './push_lib.mjs';
const sub = JSON.parse(process.env.ARGS);
console.log('PUSHSUB ' + JSON.stringify({ enc: seal(JSON.stringify(sub)) }));
