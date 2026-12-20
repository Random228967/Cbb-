// One-time: generates the VAPID keypair and prints the public key plus the sealed private key. Run through probe.yml (needs web-push installed).
import { seal } from './push_lib.mjs';
const webpush = (await import('web-push')).default;
const k = webpush.generateVAPIDKeys();
console.log('PUSHKEYS ' + JSON.stringify({ pub: k.publicKey, enc: seal(k.privateKey) }));
