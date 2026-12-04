// Renders the original code-drawn art (src/art-source/) to PNGs in public/art/.
//   npm run art            writes only files that don't exist yet (your replacements are safe)
//   npm run art -- --force overwrites everything with the original drawings
import { createServer } from 'vite'
import react from '@vitejs/plugin-react'
import sharp from 'sharp'
import { renderToStaticMarkup } from 'react-dom/server'
import { existsSync, mkdirSync } from 'node:fs'
import { dirname, join } from 'node:path'

const force = process.argv.includes('--force')
const server = await createServer({ configFile: false, plugins: [react()], server: { middlewareMode: true }, appType: 'custom', logLevel: 'error', optimizeDeps: { noDiscovery: true, entries: [] } })
try {
  const { ART } = await server.ssrLoadModule('/src/art-source/index.tsx')
  let wrote = 0
  let kept = 0
  for (const item of ART) {
    const out = join('public/art', item.file)
    if (existsSync(out) && !force) {
      kept++
      continue
    }
    mkdirSync(dirname(out), { recursive: true })
    const svg = typeof item.svg === 'string' ? item.svg : renderToStaticMarkup(item.svg)
    if (item.pixel) {
      // Render tiny, then scale up with hard edges so pixel art stays crisp.
      const small = await sharp(Buffer.from(svg), { density: 72 }).resize(item.width / 8, item.height / 8, { fit: 'fill' }).png().toBuffer()
      await sharp(small).resize(item.width, item.height, { kernel: 'nearest' }).png().toFile(out)
    } else {
      await sharp(Buffer.from(svg), { density: 600 }).resize(item.width, item.height, { fit: 'fill' }).png({ compressionLevel: 9 }).toFile(out)
    }
    wrote++
    console.log('wrote', out)
  }
  console.log(`\n${wrote} written, ${kept} kept (already there${force ? '' : '; use --force to overwrite'})`)
} finally {
  await server.close()
}
