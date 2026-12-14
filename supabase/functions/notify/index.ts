// Supabase Edge Function: sends queued notifications (public.notification_outbox) with Web Push.
//
// Called by the database (public.kick_notify, via pg_net) when something is waiting; not by the app.
// It checks a shared secret instead of a user session, so JWT verification is off for it
// (supabase/config.jsonc). Deploy with:
//   npx supabase secrets set NOTIFY_SECRET=... VAPID_PUBLIC_KEY=... VAPID_PRIVATE_KEY=... VAPID_SUBJECT=mailto:you@example.com
//   npx supabase functions deploy notify
// `npm run vapid` prints a key pair and a secret. SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are provided
// by the platform (set them yourself when self-hosting).

import webpush from 'npm:web-push@3.6.7'

interface Outbox {
  id: number
  user_id: string
  kind: string
  title: string
  body: string
  url: string
}

interface Subscription {
  id: string
  user_id: string
  endpoint: string
  p256dh: string
  auth: string
}

const env = (k: string) => Deno.env.get(k) ?? ''

Deno.serve(async (req) => {
  if (req.method !== 'POST') return new Response('method not allowed', { status: 405 })
  const secret = env('NOTIFY_SECRET')
  const given = (req.headers.get('Authorization') ?? '').replace(/^Bearer\s+/i, '')
  if (!secret || !sameText(given, secret)) return new Response('forbidden', { status: 403 })

  const pub = env('VAPID_PUBLIC_KEY')
  const priv = env('VAPID_PRIVATE_KEY')
  if (!pub || !priv) return new Response('VAPID keys are not configured', { status: 500 })
  webpush.setVapidDetails(env('VAPID_SUBJECT') || 'mailto:owner@our-space.invalid', pub, priv)

  let sent = 0
  // A few rounds so a burst is cleared in one call; each round claims a batch.
  for (let round = 0; round < 5; round++) {
    const rows = (await rest('POST', 'rpc/claim_notifications', { max_rows: 50 })) as Outbox[]
    if (!rows.length) break
    const users = [...new Set(rows.map((r) => r.user_id))]
    const subs = (await rest('GET', `push_subscriptions?select=id,user_id,endpoint,p256dh,auth&user_id=in.(${users.join(',')})`)) as Subscription[]

    for (const user of users) {
      const mine = rows.filter((r) => r.user_id === user)
      const devices = subs.filter((s) => s.user_id === user)
      if (!devices.length) {
        await mark(mine.map((r) => r.id), 'no devices')
        continue
      }
      for (const message of group(mine)) {
        let delivered = false
        let lastError = ''
        for (const d of devices) {
          try {
            await webpush.sendNotification(
              { endpoint: d.endpoint, keys: { p256dh: d.p256dh, auth: d.auth } },
              JSON.stringify({ title: message.title, body: message.body, url: message.url, tag: message.tag }),
              { TTL: 60 * 60 * 12, urgency: message.kind === 'event' ? 'high' : 'normal' },
            )
            delivered = true
          } catch (e) {
            const status = (e as { statusCode?: number }).statusCode
            if (status === 404 || status === 410) {
              // The device unsubscribed or the browser dropped it.
              await rest('DELETE', `push_subscriptions?id=eq.${d.id}`)
            } else {
              lastError = `${status ?? ''} ${(e as Error).message ?? e}`.trim().slice(0, 300)
            }
          }
        }
        // Sent if any device took it; with only gone devices there's nothing to retry either.
        if (delivered || !lastError) {
          await mark(message.ids, delivered ? null : 'no devices')
          if (delivered) sent++
        } else {
          await rest('PATCH', `notification_outbox?id=in.(${message.ids.join(',')})`, { error: lastError })
        }
      }
    }
  }
  return new Response(JSON.stringify({ sent }), { headers: { 'Content-Type': 'application/json' } })
})

/** Three or more partner updates for one person become one summary message. */
function group(rows: Outbox[]): { ids: number[]; kind: string; title: string; body: string; url: string; tag: string }[] {
  const activity = rows.filter((r) => r.kind === 'activity')
  const rest = rows.filter((r) => r.kind !== 'activity' || activity.length < 3)
  const out = rest.map((r) => ({ ids: [r.id], kind: r.kind, title: r.title, body: r.body, url: r.url, tag: `${r.kind}-${r.id}` }))
  if (activity.length >= 3) {
    out.push({
      ids: activity.map((r) => r.id),
      kind: 'activity',
      title: `${activity.length} updates from your partner`,
      body: activity.map((r) => r.title).join(' · ').slice(0, 300),
      url: '#/',
      tag: 'activity-summary',
    })
  }
  return out
}

async function mark(ids: number[], error: string | null) {
  if (!ids.length) return
  await rest('PATCH', `notification_outbox?id=in.(${ids.join(',')})`, { sent_at: new Date().toISOString(), error })
}

/** PostgREST with the service role (bypasses RLS; the outbox has no user access). */
async function rest(method: string, path: string, body?: unknown): Promise<unknown> {
  const key = env('SUPABASE_SERVICE_ROLE_KEY')
  const res = await fetch(`${env('SUPABASE_URL')}/rest/v1/${path}`, {
    method,
    headers: {
      apikey: key,
      Authorization: `Bearer ${key}`,
      'Content-Type': 'application/json',
      Prefer: 'return=representation',
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  })
  if (!res.ok) throw new Error(`${method} ${path.split('?')[0]}: ${res.status} ${await res.text()}`)
  const text = await res.text()
  return text ? JSON.parse(text) : null
}

/** Compares secrets without an early exit on the first difference. */
function sameText(a: string, b: string): boolean {
  const x = new TextEncoder().encode(a)
  const y = new TextEncoder().encode(b)
  let diff = x.length ^ y.length
  for (let i = 0; i < Math.max(x.length, y.length); i++) diff |= (x[i] ?? 0) ^ (y[i] ?? 0)
  return diff === 0
}
