import { useEffect, useState } from 'react'
import { Bell, BellOff, Send } from 'lucide-react'
import { backend } from '../data/backend'
import { DEMO_MODE, VAPID_PUBLIC_KEY } from '../lib/config'
import { errorMessage } from '../lib/format'
import { currentSubscription, deviceTimeZone, permission, pushSupport, subscribe, unsubscribe } from '../lib/push'
import { DEFAULT_NOTIFICATION_PREFS, type NotificationPrefs } from '../lib/types'
import { useToast } from '../state/Toasts'

/** Settings → Notifications: this device on/off, which kinds, the morning time and quiet hours. */
export function NotificationSettings() {
  const toast = useToast()
  const [prefs, setPrefs] = useState<NotificationPrefs | null>(null)
  const [deviceOn, setDeviceOn] = useState(false)
  const [busy, setBusy] = useState(false)
  const support = pushSupport()
  const tz = deviceTimeZone()

  useEffect(() => {
    let live = true
    backend
      .loadNotificationPrefs()
      .then((p) => live && setPrefs(p))
      .catch(() => live && setPrefs({ ...DEFAULT_NOTIFICATION_PREFS, timeZone: tz }))
    if (support === 'ok')
      void currentSubscription()
        .then((s) => live && setDeviceOn(!!s && permission() === 'granted'))
        .catch(() => undefined)
    return () => {
      live = false
    }
  }, [support, tz])

  const save = async (next: NotificationPrefs) => {
    const withTz = { ...next, timeZone: tz }
    setPrefs(withTz)
    try {
      await backend.saveNotificationPrefs(withTz)
    } catch (e) {
      toast.error(errorMessage(e))
    }
  }

  const turnOn = async () => {
    setBusy(true)
    try {
      const sub = await subscribe(VAPID_PUBLIC_KEY)
      await backend.savePushSubscription(sub)
      await backend.saveNotificationPrefs({ ...(prefs ?? DEFAULT_NOTIFICATION_PREFS), timeZone: tz })
      setDeviceOn(true)
      toast.ok('Notifications are on for this device')
    } catch (e) {
      toast.error(errorMessage(e))
    } finally {
      setBusy(false)
    }
  }

  const turnOff = async () => {
    setBusy(true)
    try {
      const endpoint = await unsubscribe()
      if (endpoint) await backend.deletePushSubscription(endpoint)
      setDeviceOn(false)
      toast.ok('Notifications are off for this device')
    } catch (e) {
      toast.error(errorMessage(e))
    } finally {
      setBusy(false)
    }
  }

  const test = async () => {
    try {
      await backend.sendTestNotification()
      toast.ok('Test sent: it should arrive within a minute')
    } catch (e) {
      toast.error(errorMessage(e))
    }
  }

  const blocker = DEMO_MODE
    ? 'Notifications work in the hosted app. In the demo, only these choices are kept (in this browser).'
    : !VAPID_PUBLIC_KEY
      ? 'Notifications aren’t set up on the server yet (see ARCHITECTURE → Notifications).'
      : support === 'ios-needs-install'
        ? 'On iPad and iPhone, notifications only work from the app: Share → Add to Home Screen, open Our Space from there, and turn them on here.'
        : support === 'unsupported'
          ? 'This browser can’t receive notifications.'
          : permission() === 'denied' && !deviceOn
            ? 'Notifications are blocked for this app. Allow them in the browser or system settings, then come back here.'
            : null

  const p = prefs
  const quietOn = !!p?.quietStart && !!p?.quietEnd

  return (
    <section className="card notify-settings">
      <h2>Notifications</h2>
      {blocker ? (
        <p className="muted small">{blocker}</p>
      ) : (
        <div className="row-wrap">
          {deviceOn ? (
            <>
              <button className="btn" onClick={() => void turnOff()} disabled={busy}>
                <BellOff size={18} aria-hidden /> Turn off on this device
              </button>
              <button className="btn ghost" onClick={() => void test()}>
                <Send size={18} aria-hidden /> Send a test
              </button>
            </>
          ) : (
            <button className="btn primary" onClick={() => void turnOn()} disabled={busy}>
              <Bell size={18} aria-hidden /> {busy ? 'Turning on…' : 'Turn on for this device'}
            </button>
          )}
        </div>
      )}
      {!blocker && <p className="muted small">Turn them on on each device you want them on: your phone, the iPad, or both.</p>}

      {p && (
        <fieldset className="notify-kinds">
          <legend>Tell me about</legend>
          <label className="check">
            <input type="checkbox" checked={p.tasks} onChange={(e) => void save({ ...p, tasks: e.target.checked })} />
            <span>Tasks due today and overdue (each morning)</span>
          </label>
          <label className="check">
            <input type="checkbox" checked={p.events} onChange={(e) => void save({ ...p, events: e.target.checked })} />
            <span>Calendar reminders (set on each event)</span>
          </label>
          <label className="check">
            <input type="checkbox" checked={p.activity} onChange={(e) => void save({ ...p, activity: e.target.checked })} />
            <span>What my partner adds or rates</span>
          </label>
          <label className="check">
            <input type="checkbox" checked={p.anniversaries} onChange={(e) => void save({ ...p, anniversaries: e.target.checked })} />
            <span>Milestone anniversaries (“3 years ago today”)</span>
          </label>
        </fieldset>
      )}

      {p && (
        <div className="notify-times">
          <label className="field">
            <span>Morning message at</span>
            <input type="time" value={p.morningTime} onChange={(e) => e.target.value && void save({ ...p, morningTime: e.target.value })} />
          </label>
          <label className="check">
            <input
              type="checkbox"
              checked={quietOn}
              onChange={(e) => void save({ ...p, quietStart: e.target.checked ? '22:00' : null, quietEnd: e.target.checked ? '08:00' : null })}
            />
            <span>Quiet hours for partner updates</span>
          </label>
          {quietOn && (
            <div className="row-wrap">
              <label className="field">
                <span>From</span>
                <input type="time" value={p.quietStart ?? ''} onChange={(e) => e.target.value && void save({ ...p, quietStart: e.target.value })} />
              </label>
              <label className="field">
                <span>Until</span>
                <input type="time" value={p.quietEnd ?? ''} onChange={(e) => e.target.value && void save({ ...p, quietEnd: e.target.value })} />
              </label>
            </div>
          )}
          <p className="muted small">
            Times are in {tz}. Reminders you set on events always arrive on time; partner updates wait until quiet hours end.
          </p>
        </div>
      )}
    </section>
  )
}
