// Builds every app icon from public/art/app-icon.png (run: npm run icons).
// app-icon.png should be a full-bleed square, ideally 1024×1024, with the important part in the
// middle ~80%. The favicon comes from public/art/logo.png (rounded tile on transparent).
import sharp from 'sharp'
import { mkdirSync } from 'node:fs'

const SRC = 'public/art/app-icon.png'
mkdirSync('public/icons', { recursive: true })

for (const [name, size] of [
  ['icon-192.png', 192],
  ['icon-512.png', 512],
  ['apple-touch-icon.png', 180],
]) {
  await sharp(SRC).resize(size, size, { fit: 'cover' }).flatten({ background: await cornerColour() }).png().toFile(`public/icons/${name}`)
  console.log('wrote', name)
}

// Maskable: Android may crop to a circle, so shrink the art to 75% and pad with its own background colour.
const bg = await cornerColour()
const inner = await sharp(SRC).resize(384, 384, { fit: 'cover' }).toBuffer()
await sharp({ create: { width: 512, height: 512, channels: 4, background: bg } })
  .composite([{ input: inner, left: 64, top: 64 }])
  .png()
  .toFile('public/icons/icon-maskable-512.png')
console.log('wrote icon-maskable-512.png')

await sharp('public/art/logo.png').resize(64, 64).png().toFile('public/favicon.png')
console.log('wrote favicon.png')

/** The top-left pixel of the source: used to pad the maskable icon. */
async function cornerColour() {
  const { data } = await sharp(SRC).extract({ left: 0, top: 0, width: 1, height: 1 }).raw().toBuffer({ resolveWithObject: true })
  return { r: data[0], g: data[1], b: data[2], alpha: 1 }
}
