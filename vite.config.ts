/// <reference types="vitest/config" />
import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'

// BASE_PATH is set by the GitHub Pages workflow to "/<repo-name>/".
const base = process.env.BASE_PATH || '/'

export default defineConfig(({ mode }) => {
  // Demo mode is decided at build time, so a real build drops the demo backend and sample data entirely.
  const env = loadEnv(mode, process.cwd(), 'VITE_') // includes VITE_ variables set in the environment (CI)
  const demo = !env.VITE_SUPABASE_URL?.trim() || !env.VITE_SUPABASE_ANON_KEY?.trim()
  return {
    base,
    define: {
      __APP_VERSION__: JSON.stringify(process.env.npm_package_version ?? '0.0.0'),
      __DEMO_MODE__: JSON.stringify(demo),
    },
    test: {
      environment: 'jsdom',
      setupFiles: ['src/test/setup.ts'],
      include: ['src/**/*.test.{ts,tsx}'],
    },
    plugins: [
      react(),
      VitePWA({
        registerType: 'autoUpdate',
        includeAssets: ['favicon.png', 'icons/apple-touch-icon.png'],
        manifest: {
          name: 'Our Space',
          short_name: 'Our Space',
          description: 'A private shared space for two: movies now, the whole household later.',
          theme_color: '#f5f4f1',
          background_color: '#f5f4f1',
          display: 'standalone',
          orientation: 'any',
          start_url: base,
          scope: base,
          icons: [
            { src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png' },
            { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png' },
            { src: 'icons/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
          ],
        },
        workbox: {
          globPatterns: ['**/*.{js,css,html,svg,png,woff2}'],
          globIgnores: ['art/app-icon.png'], // only the source for npm run icons
          navigateFallback: 'index.html',
          importScripts: ['push-sw.js'], // Web Push handlers (public/push-sw.js)
          runtimeCaching: [
            {
              // Posters and backdrops: keep a local copy so the collection still looks right offline.
              urlPattern: /^https:\/\/image\.tmdb\.org\/t\/p\//,
              handler: 'CacheFirst',
              options: {
                cacheName: 'tmdb-images',
                expiration: { maxEntries: 600, maxAgeSeconds: 60 * 60 * 24 * 60 },
                cacheableResponse: { statuses: [0, 200] },
              },
            },
          ],
        },
      }),
    ],
  }
})
