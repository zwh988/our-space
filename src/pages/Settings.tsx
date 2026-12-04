import { useEffect, useState } from 'react'
import { Copy, Download, LogOut, RotateCcw } from 'lucide-react'
import { backend } from '../data/backend'
import { resetDemo } from '../data/demoBackend'
import { DEMO_MODE } from '../lib/config'
import { useSession } from '../state/Session'
import { useCollection } from '../state/Collection'
import { useToast } from '../state/Toasts'
import { AVATARS, AVATAR_KEYS, PixelAvatar } from '../components/PixelAvatar'
import { errorMessage, formatDate, todayISO } from '../lib/format'
import { displayLogin } from '../lib/login'
import { TIERS } from '../lib/tiers'
import { TierBadge } from '../components/TierBadge'
import { ConfirmDialog } from '../components/Dialog'

export function AvatarPicker({ value, onChange }: { value: string; onChange(v: string): void }) {
  return (
    <div className="avatar-picker" role="radiogroup" aria-label="Avatar">
      {AVATAR_KEYS.map((k) => (
        <button type="button" key={k} role="radio" aria-checked={value === k} className={`avatar-option ${value === k ? 'on' : ''}`} onClick={() => onChange(k)}>
          <PixelAvatar avatar={k} size={48} />
          <span>{AVATARS[k].label}</span>
        </button>
      ))}
    </div>
  )
}

export function Settings() {
  const { me, partner, membership, user, refreshMembership, signOut } = useSession()
  const c = useCollection()
  const toast = useToast()
  const [name, setName] = useState(me?.displayName ?? '')
  const [avatar, setAvatar] = useState(me?.avatar ?? 'cat')
  const [busy, setBusy] = useState(false)
  const [confirmReset, setConfirmReset] = useState(false)

  useEffect(() => {
    setName(me?.displayName ?? '')
    setAvatar(me?.avatar ?? 'cat')
  }, [me])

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

  const exportData = () => {
    const titles = new Map(c.data.movies.map((m) => [m.id, m.title]))
    const payload = {
      format: 'our-space-export',
      version: 1,
      exportedAt: new Date().toISOString(),
      household: { id: membership.household.id, name: membership.household.name },
      members: membership.members,
      movies: c.data.movies,
      watchlist: c.data.watchlist.map((w) => ({ ...w, title: titles.get(w.movieId) })),
      watched: c.data.watched.map((w) => ({ ...w, title: titles.get(w.movieId) })),
      ratings: c.data.ratings.map((r) => ({ ...r, title: titles.get(r.movieId) })),
    }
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
          <p>Download everything in your movie collection as a JSON file: movies, watchlist, watch history, ratings and reviews.</p>
          <p className="muted small">
            {c.data.movies.length} movies · last synced {c.lastSynced ? formatDate(c.lastSynced, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : 'never'}
          </p>
          <button className="btn" onClick={exportData} disabled={!c.loaded}>
            <Download size={18} aria-hidden /> Export our data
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
          resetDemo()
          location.reload()
        }}
      />
    </div>
  )
}
