import { useState } from 'react'
import { Copy, Download, LogOut, RotateCcw } from 'lucide-react'
import { backend } from '../data/backend'
import { resetDemo } from '../data/demoBackend'
import { DEMO_MODE } from '../lib/config'
import { useSession } from '../state/Session'
import { useCollection } from '../state/Collection'
import { useFood } from '../state/Food'
import { useDates } from '../state/Dates'
import { useTasks } from '../state/Tasks'
import { useCalendar } from '../state/Calendar'
import { useToast } from '../state/Toasts'
import { PixelAvatar } from '../components/PixelAvatar'
import { AvatarPicker } from '../components/AvatarPicker'
import { errorMessage, formatDate, todayISO } from '../lib/format'
import type { PhotoBucket } from '../lib/types'
import { displayLogin } from '../lib/login'
import { TIERS } from '../lib/tiers'
import { TierBadge } from '../components/TierBadge'
import { ConfirmDialog } from '../components/Dialog'
import { NotificationSettings } from '../components/NotificationSettings'

export function Settings() {
  const { me, partner, membership, user, refreshMembership, signOut } = useSession()
  const c = useCollection()
  const food = useFood()
  const dates = useDates()
  const tasks = useTasks()
  const cal = useCalendar()
  const toast = useToast()
  const [name, setName] = useState(me?.displayName ?? '')
  const [avatar, setAvatar] = useState(me?.avatar ?? 'cat')
  const [busy, setBusy] = useState(false)
  const [confirmReset, setConfirmReset] = useState(false)
  const [exporting, setExporting] = useState(false)
  const [withPhotos, setWithPhotos] = useState(true)

  // When my saved profile changes (here or on another device), show it.
  const [shownMe, setShownMe] = useState(me)
  if (me !== shownMe) {
    setShownMe(me)
    setName(me?.displayName ?? '')
    setAvatar(me?.avatar ?? 'cat')
  }

  if (!membership) return null
  const dirty = name.trim() !== me?.displayName || avatar !== me?.avatar

  const saveProfile = async () => {
    if (!navigator.onLine) return toast.error('You’re offline. Profile changes need a connection.')
    setBusy(true)
    try {
      await backend.updateProfile(membership.household.id, name.trim(), avatar)
      await refreshMembership()
      toast.ok('Profile saved')
    } catch (e) {
      toast.error(errorMessage(e))
    } finally {
      setBusy(false)
    }
  }

  const exportData = async () => {
    setExporting(true)
    try {
      await downloadExport()
    } catch (e) {
      toast.error(errorMessage(e))
    } finally {
      setExporting(false)
    }
  }

  const downloadExport = async () => {
    // Review photos are embedded as data URLs, so the file holds everything.
    const missing: string[] = []
    const embed = async (bucket: PhotoBucket, paths: string[]) => {
      const out: Record<string, string> = {}
      if (!withPhotos) return out // "Include photos" off: only the paths stay (in each record)
      for (const path of paths) {
        try {
          out[path] = await toDataUrl(await backend.photoUrl(bucket, path))
        } catch {
          missing.push(path)
        }
      }
      return out
    }
    const foodPhotos = await embed('food-photos', food.data.ratings.flatMap((r) => r.photos))
    const datePhotos = await embed('date-photos', dates.data.ratings.flatMap((r) => r.photos))
    // The renovation isn't loaded outside the Household pages, so fetch it now.
    const reno = await backend.loadRenovation(membership.household.id)
    const renoPhotos = await embed('renovation-photos', reno.products.flatMap((p) => (p.photo ? [p.photo] : [])))
    const spending = await backend.loadExpenses(membership.household.id)
    const receipts = await embed('receipt-photos', spending.expenses.flatMap((e) => (e.receipt ? [e.receipt] : [])))
    const budgets = await backend.loadBudgets(membership.household.id)
    const memories = await backend.loadMemories(membership.household.id)
    const memoryPhotos = await embed('memory-photos', memories.memories.flatMap((m) => m.photos))
    const ideaTitles = new Map(dates.data.ideas.map((i) => [i.id, i.title]))
    const placeNames = new Map(food.data.places.map((p) => [p.id, p.name]))
    const taskTitles = new Map(tasks.data.tasks.map((t) => [t.id, t.title]))
    const titles = new Map(c.data.movies.map((m) => [m.id, m.title]))
    const payload = {
      format: 'our-space-export',
      version: 9, // 4: adds tasks; 5: adds the calendar; 6: adds the renovation; 7: adds expenses; 8: adds budgets and savings goals; 9: adds memories, event reminders and the photos option
      photosIncluded: withPhotos,
      exportedAt: new Date().toISOString(),
      household: { id: membership.household.id, name: membership.household.name },
      members: membership.members,
      movies: c.data.movies,
      watchlist: c.data.watchlist.map((w) => ({ ...w, title: titles.get(w.movieId) })),
      watched: c.data.watched.map((w) => ({ ...w, title: titles.get(w.movieId) })),
      ratings: c.data.ratings.map((r) => ({ ...r, title: titles.get(r.movieId) })),
      food: {
        places: food.data.places,
        visits: food.data.visits.map((v) => ({ ...v, place: placeNames.get(v.placeId) })),
        ratings: food.data.ratings.map((r) => ({ ...r, place: placeNames.get(r.placeId) })),
        photos: foodPhotos,
      },
      dates: {
        ideas: dates.data.ideas,
        completions: dates.data.completions.map((x) => ({ ...x, idea: ideaTitles.get(x.ideaId) })),
        ratings: dates.data.ratings.map((r) => ({ ...r, idea: ideaTitles.get(r.ideaId) })),
        photos: datePhotos,
      },
      tasks: {
        tasks: tasks.data.tasks,
        completions: tasks.data.completions.map((x) => ({ ...x, task: taskTitles.get(x.taskId) })),
      },
      calendar: {
        events: cal.data.events.map((e) => ({ ...e, dateIdea: e.dateIdeaId ? ideaTitles.get(e.dateIdeaId) : undefined })),
      },
      // Amounts are whole cents.
      renovation: { ...reno, photos: renoPhotos },
      // otherShareCents: what the person who didn't pay owes the one who did.
      expenses: { ...spending, receipts },
      // A budget applies from its month until a later one for the same category ('total' = overall; null amount = none).
      // Goal entries: positive = put in, negative = taken out.
      budgets,
      // link: the one movie (movies[].id), food place, date idea or calendar event a memory goes with.
      memories: { ...memories, photos: memoryPhotos },
    }
    if (missing.length) toast.error(`${missing.length} photo(s) couldn’t be included. Check your connection and export again.`)
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' })
    const a = document.createElement('a')
    a.href = URL.createObjectURL(blob)
    a.download = `our-space-export-${todayISO()}.json`
    a.click()
    setTimeout(() => URL.revokeObjectURL(a.href), 1000)
  }

  return (
    <div className="page settings">
      <header className="page-head">
        <h1>Settings</h1>
      </header>

      <div className="settings-grid">
        <section className="card">
          <h2>Your profile</h2>
          <p className="muted small">Signed in as {displayLogin(user?.email)}</p>
          <label className="field">
            <span>Display name</span>
            <input value={name} maxLength={40} onChange={(e) => setName(e.target.value)} />
          </label>
          <fieldset className="field">
            <legend>Avatar</legend>
            <AvatarPicker value={avatar} onChange={setAvatar} />
          </fieldset>
          <div className="row-end">
            <button className="btn primary" disabled={!dirty || !name.trim() || busy} onClick={saveProfile}>
              {busy ? 'Saving…' : 'Save profile'}
            </button>
          </div>
        </section>

        <section className="card">
          <h2>{membership.household.name}</h2>
          <div className="people-list">
            {membership.members.map((m) => (
              <div key={m.userId} className="person">
                <PixelAvatar avatar={m.avatar} size={40} />
                <span>
                  {m.displayName}
                  {m.userId === user?.id ? ' (you)' : ''}
                </span>
              </div>
            ))}
          </div>
          {!partner && (
            <>
              <p>Invite your partner: after they sign in for the first time, they choose “Join my partner” and enter this code.</p>
              <div className="invite">
                <code>{membership.household.inviteCode}</code>
                <button
                  className="btn small"
                  onClick={() => {
                    void navigator.clipboard?.writeText(membership.household.inviteCode)
                    toast.ok('Invite code copied')
                  }}
                >
                  <Copy size={16} aria-hidden /> Copy
                </button>
              </div>
            </>
          )}
        </section>

        <NotificationSettings />

        <section className="card">
          <h2>Rating tiers</h2>
          <p className="muted small">Tiers are about how much you personally enjoyed a movie — not a score.</p>
          <ul className="tier-legend">
            {TIERS.map((t) => (
              <li key={t.tier}>
                <TierBadge tier={t.tier} />
                <span>
                  <strong>{t.label}</strong> — {t.meaning}
                </span>
              </li>
            ))}
          </ul>
        </section>

        <section className="card">
          <h2>Your data</h2>
          <p>Download everything as one JSON file: movies and series, watch history, food places and visits, date ideas and the dates you did, tasks, calendar events, the renovation plan, expenses and settle-ups, budgets and savings goals, memories, and both your ratings, reviews and photos.</p>
          <label className="check">
            <input type="checkbox" checked={withPhotos} onChange={(e) => setWithPhotos(e.target.checked)} />
            <span>Include photos (a much bigger file)</span>
          </label>
          <p className="muted small">
            {c.data.movies.length} titles · {food.data.places.length} places · last synced {c.lastSynced ? formatDate(c.lastSynced, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : 'never'}
          </p>
          <button className="btn" onClick={() => void exportData()} disabled={!c.loaded || !food.loaded || !dates.loaded || !tasks.loaded || !cal.loaded || exporting}>
            <Download size={18} aria-hidden /> {exporting ? 'Preparing export…' : 'Export our data'}
          </button>
        </section>

        <section className="card">
          <h2>About</h2>
          <p className="tmdb-credit">This product uses the TMDB API but is not endorsed or certified by TMDB. Movie posters and information come from The Movie Database (TMDB).</p>
          <p className="muted small">Our Space v{__APP_VERSION__}</p>
          <div className="row-wrap">
            <button className="btn" onClick={() => void signOut()}>
              <LogOut size={18} aria-hidden /> Sign out
            </button>
            {DEMO_MODE && (
              <button className="btn ghost danger-text" onClick={() => setConfirmReset(true)}>
                <RotateCcw size={18} aria-hidden /> Reset demo data
              </button>
            )}
          </div>
        </section>
      </div>

      <ConfirmDialog
        open={confirmReset}
        onClose={() => setConfirmReset(false)}
        title="Reset the demo?"
        body="All demo movies, ratings and history stored in this browser go back to the starting sample."
        confirmLabel="Reset"
        danger
        onConfirm={() => {
          if (DEMO_MODE) resetDemo()
          location.reload()
        }}
      />
    </div>
  )
}

async function toDataUrl(url: string): Promise<string> {
  if (url.startsWith('data:')) return url
  const res = await fetch(url)
  if (!res.ok) throw new Error('Photo download failed')
  const blob = await res.blob()
  return await new Promise((resolve, reject) => {
    const fr = new FileReader()
    fr.onload = () => resolve(String(fr.result))
    fr.onerror = () => reject(new Error('Photo download failed'))
    fr.readAsDataURL(blob)
  })
}
