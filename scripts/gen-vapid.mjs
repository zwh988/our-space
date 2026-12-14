// Prints a Web Push (VAPID) key pair and a random secret for the `notify` function (run: npm run vapid).
// Public key → the VITE_VAPID_PUBLIC_KEY repository variable and the VAPID_PUBLIC_KEY function secret.
// Private key and NOTIFY_SECRET → function secrets only. Never commit them.
import { createECDH, randomBytes } from 'node:crypto'

const ecdh = createECDH('prime256v1')
ecdh.generateKeys()
const b64url = (buf) => buf.toString('base64url')
console.log(`VAPID_PUBLIC_KEY=${b64url(ecdh.getPublicKey())}`)
console.log(`VAPID_PRIVATE_KEY=${b64url(ecdh.getPrivateKey())}`)
console.log(`NOTIFY_SECRET=${b64url(randomBytes(32))}`)
