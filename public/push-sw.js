// Web Push handlers, loaded into the generated service worker (vite.config.ts → workbox.importScripts).
// A message is JSON: { title, body, url, tag }. `url` is a hash route such as "#/plans/calendar?e=…".

self.addEventListener('push', (event) => {
  let data = {}
  try {
    data = event.data ? event.data.json() : {}
  } catch {
    data = { body: event.data ? event.data.text() : '' }
  }
  const scope = self.registration.scope
  event.waitUntil(
    self.registration.showNotification(data.title || 'Our Space', {
      body: data.body || '',
      tag: data.tag || undefined,
      icon: new URL('icons/icon-192.png', scope).href,
      badge: new URL('icons/icon-192.png', scope).href,
      data: { url: new URL(data.url || '#/', scope).href },
    }),
  )
})

self.addEventListener('notificationclick', (event) => {
  event.notification.close()
  const url = (event.notification.data && event.notification.data.url) || self.registration.scope
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(async (windows) => {
      for (const w of windows) {
        if (w.url.startsWith(self.registration.scope) && 'focus' in w) {
          await w.focus()
          if ('navigate' in w) return w.navigate(url)
          return
        }
      }
      return self.clients.openWindow(url)
    }),
  )
})
