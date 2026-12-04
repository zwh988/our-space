// Rasterises the app mark into the PNG icons PWAs need (run: npm run icons).
import sharp from 'sharp'
import { mkdirSync } from 'node:fs'

const mark = (pad) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${-pad} ${-pad} ${64 + pad * 2} ${64 + pad * 2}">
<rect x="${-pad}" y="${-pad}" width="${64 + pad * 2}" height="${64 + pad * 2}" fill="#3f3e45"/>
<path d="M14 30 32 15l18 15v19a3 3 0 0 1-3 3H17a3 3 0 0 1-3-3Z" fill="#f5f4f1" stroke="#2a2a2e" stroke-width="3.5" stroke-linejoin="round"/>
<path d="M10 32 32 13l22 19" fill="none" stroke="#c9908f" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>
<path d="M32 44s-7-4.2-7-9a3.8 3.8 0 0 1 7-2 3.8 3.8 0 0 1 7 2c0 4.8-7 9-7 9Z" fill="#c9908f" stroke="#2a2a2e" stroke-width="2.5" stroke-linejoin="round"/>
<rect x="44" y="8" width="4" height="4" fill="#d6b874"/><rect x="50" y="14" width="3" height="3" fill="#d6b874"/></svg>`

mkdirSync('public/icons', { recursive: true })
const out = [
  ['icon-192.png', 192, 4],
  ['icon-512.png', 512, 4],
  ['icon-maskable-512.png', 512, 16], // extra padding for the maskable safe zone
  ['apple-touch-icon.png', 180, 6],
]
for (const [name, size, pad] of out) {
  await sharp(Buffer.from(mark(pad))).resize(size, size).png().toFile(`public/icons/${name}`)
  console.log('wrote', name)
}
