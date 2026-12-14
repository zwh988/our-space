// Web Push on this device: support checks, subscribing and unsubscribing. Talks only to the browser;
// saving the subscription goes through the backend.
import type { PushSubscriptionInput } from './types'

export type PushSupport =
  | 'ok'
  /** iPhone/iPad in a browser tab: push works only from the app added to the Home Screen. */
  | 'ios-needs-install'
  | 'unsupported'

export function pushSupport(): PushSupport {
  const nav = typeof navigator === 'undefined' ? undefined : navigator
  const ok = !!nav && 'serviceWorker' in nav && typeof window !== 'undefined' && 'PushManager' in window && 'Notification' in window
  if (ok) return 'ok'
  return isIOS() && !isStandalone() ? 'ios-needs-install' : 'unsupported'
}

export function isIOS(): boolean {
  if (typeof navigator === 'undefined') return false
  // iPadOS reports itself as a Mac; touch points tell them apart.
  return /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
}

export function isStandalone(): boolean {
  if (typeof window === 'undefined') return false
  return window.matchMedia?.('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone === true
}

/** The browser's permission for notifications ('default' = not asked yet). */
export const permission = (): NotificationPermission => (typeof Notification === 'undefined' ? 'denied' : Notification.permission)

async function registration(): Promise<ServiceWorkerRegistration | null> {
  if (!('serviceWorker' in navigator)) return null
  // The service worker isn't registered in development builds; don't wait forever for it.
  const existing = await navigator.serviceWorker.getRegistration()
  if (!existing) return null
  return navigator.serviceWorker.ready
}

/** This device's current subscription, if notifications are on here. */
export async function currentSubscription(): Promise<PushSubscription | null> {
  const reg = await registration()
  return reg ? reg.pushManager.getSubscription() : null
}

/** Asks for permission (if needed) and subscribes. Returns what the server needs to reach this device. */
export async function subscribe(vapidPublicKey: string): Promise<PushSubscriptionInput> {
  const reg = await registration()
  if (!reg) throw new Error('Notifications need the installed app (the offline service worker isn’t running here).')
  const result = await Notification.requestPermission()
  if (result !== 'granted') throw new Error('Notifications are blocked for this app. Allow them in the browser or system settings, then try again.')
  const sub =
    (await reg.pushManager.getSubscription()) ??
    (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: base64UrlToBytes(vapidPublicKey) }))
  const json = sub.toJSON()
  if (!json.endpoint || !json.keys?.p256dh || !json.keys?.auth) throw new Error('The browser gave an incomplete subscription.')
  return { endpoint: json.endpoint, p256dh: json.keys.p256dh, auth: json.keys.auth, device: deviceName() }
}

/** Unsubscribes this device; returns the endpoint that was removed (to delete it on the server too). */
export async function unsubscribe(): Promise<string | null> {
  const sub = await currentSubscription()
  if (!sub) return null
  const endpoint = sub.endpoint
  await sub.unsubscribe()
  return endpoint
}

/** A short label for the device list ("iPad", "Android", "Windows"). */
export function deviceName(): string {
  const ua = typeof navigator === 'undefined' ? '' : navigator.userAgent
  if (/iPad/.test(ua) || (isIOS() && !/iPhone/.test(ua))) return 'iPad'
  if (/iPhone/.test(ua)) return 'iPhone'
  if (/Android/.test(ua)) return 'Android'
  if (/Windows/.test(ua)) return 'Windows'
  if (/Mac/.test(ua)) return 'Mac'
  return 'Browser'
}

/** The device's IANA time zone, e.g. "Asia/Singapore". */
export const deviceTimeZone = (): string => Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC'

export function base64UrlToBytes(text: string): Uint8Array<ArrayBuffer> {
  const pad = '='.repeat((4 - (text.length % 4)) % 4)
  const raw = atob((text + pad).replace(/-/g, '+').replace(/_/g, '/'))
  const out = new Uint8Array(new ArrayBuffer(raw.length))
  for (let i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i)
  return out
}
