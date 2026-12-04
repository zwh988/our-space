import { useEffect, useState } from 'react'
import { ArrowLeft, BookmarkMinus, BookmarkPlus, CalendarCheck, Clock, Eye, Pencil, RotateCcw, Trash2, X } from 'lucide-react'
import type { MovieMeta, WatchedRecord } from '../lib/types'
import { backdropUrl, movieDetails } from '../lib/tmdb'
import { daysAgoISO, errorMessage, formatDate, formatRuntime, todayISO, watchedLabel } from '../lib/format'
import { useCollection } from '../state/Collection'
import { useSession } from '../state/Session'
import { Poster } from './Poster'
import { RatingCard } from './RatingEditor'
import { PixelAvatar } from './PixelAvatar'
import { ConfirmDialog, Dialog } from './Dialog'
import { CloudArt, Loading } from './Illustrations'

/**
 * Movie detail. Rendered once; CSS shows it as a side panel on wide screens
 * and as a full-screen sheet on narrow ones, so folding/rotating keeps any draft.
 */
export function MovieDetail({ tmdbId, onClose }: { tmdbId: number; onClose(): void }) {
  const c = useCollection()
  const stored = c.movieByTmdb(tmdbId)
  const [fetched, setFetched] = useState<MovieMeta | null>(null)
  const [error, setError] = useState<string | null>(null)

  // Collection movies are shown from our own copy; others (and missing details) come from TMDB.
  useEffect(() => {
    let alive = true
    setError(null)
    if (stored && stored.runtime) return
    movieDetails(tmdbId)
      .then((m) => alive && setFetched(m))
      .catch((e) => alive && !stored && setError(errorMessage(e)))
    return () => {
      alive = false
    }
  }, [tmdbId, stored])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  const meta: MovieMeta | null = stored ? { ...stored, ...(fetched && !stored.runtime ? { runtime: fetched.runtime, tagline: fetched.tagline } : {}) } : fetched

  return (
    <aside className="detail" aria-label="Movie details">
      <div className="detail-bar">
        <button className="icon-btn detail-back" onClick={onClose} aria-label="Back">
          <ArrowLeft size={22} />
        </button>
        <span className="detail-bar-title">{meta?.title ?? ''}</span>
        <button className="icon-btn detail-close" onClick={onClose} aria-label="Close details">
          <X size={22} />
        </button>
      </div>
      <div className="detail-scroll">
        {meta ? (
          <DetailBody meta={meta} />
        ) : error ? (
          <div className="empty-state">
            <div className="empty-art">
              <CloudArt label="Couldn't load" />
            </div>
            <h3>Couldn’t load this movie</h3>
            <p>{c.online ? error : 'Details for movies outside your collection need a connection.'}</p>
          </div>
        ) : (
          <Loading label="Loading movie" />
        )}
      </div>
    </aside>
  )
}

function DetailBody({ meta }: { meta: MovieMeta }) {
  const c = useCollection()
  const { me, partner, memberById, user } = useSession()
  const stored = c.movieByTmdb(meta.tmdbId)
  const entry = stored ? c.watchlistEntry(stored.id) : undefined
  const watches = stored ? c.watchedRecords(stored.id) : []
  const ratings = stored ? c.ratings(stored.id) : []
  const myRating = ratings.find((r) => r.userId === user?.id)
  const partnerRating = partner ? ratings.find((r) => r.userId === partner.userId) : undefined
  const [busy, setBusy] = useState(false)
  const [watchOpen, setWatchOpen] = useState(false)
  const [confirmRemove, setConfirmRemove] = useState(false)
  const backdrop = backdropUrl(meta.backdropPath)
  const adder = entry ? memberById(entry.addedBy) : null

  const run = async (fn: () => Promise<boolean>) => {
    setBusy(true)
    await fn()
    setBusy(false)
  }

  return (
    <>
      <div className="detail-hero" style={backdrop ? { backgroundImage: `url(${backdrop})` } : undefined}>
        <div className="detail-hero-poster">
          <Poster path={meta.posterPath} title={meta.title} year={meta.releaseYear} size="w342" />
        </div>
      </div>
      <div className="detail-head">
        <h2>{meta.title}</h2>
        <p className="detail-meta">
          {[meta.releaseYear, formatRuntime(meta.runtime), meta.originalLanguage?.toUpperCase()].filter(Boolean).join(' · ')}
          {meta.tmdbRating ? <span className="tmdb-score"> · TMDB {meta.tmdbRating}</span> : null}
        </p>
        {meta.genres.length > 0 && (
          <div className="chips">
            {meta.genres.map((g) => (
              <span key={g} className="chip">
                {g}
              </span>
            ))}
          </div>
        )}
      </div>

      <div className="detail-status">
        {entry && (
          <span className="status-pill status-list">
            <BookmarkPlus size={16} aria-hidden /> On the watchlist · added by {adder?.displayName ?? 'someone'} {formatDate(entry.addedAt)}
          </span>
        )}
        {watches.length > 0 && (
          <span className="status-pill status-watched">
            <Eye size={16} aria-hidden /> Watched {watches.length > 1 ? `${watches.length}×` : ''}
            {watches[0].watchedOn ? `${watches.length > 1 ? ' · last ' : ' '}${formatDate(watches[0].watchedOn)}` : ''}
          </span>
        )}
      </div>

      <div className="detail-actions">
        {entry ? (
          <button className="btn" disabled={busy || !c.online} onClick={() => setConfirmRemove(true)}>
            <BookmarkMinus size={18} aria-hidden /> Remove from watchlist
          </button>
        ) : watches.length === 0 ? (
          <button className="btn primary" disabled={busy || !c.online} onClick={() => run(() => c.addToWatchlist(meta))}>
            <BookmarkPlus size={18} aria-hidden /> Add to watchlist
          </button>
        ) : null}
        <button className={`btn ${entry ? 'primary' : ''}`} disabled={busy || !c.online} onClick={() => setWatchOpen(true)}>
          {watches.length ? <RotateCcw size={18} aria-hidden /> : <CalendarCheck size={18} aria-hidden />}
          {watches.length ? 'Watched again' : entry ? 'Mark as watched' : 'Already watched'}
        </button>
        {watches.length > 0 && !entry && (
          <button className="btn ghost" disabled={busy || !c.online} onClick={() => run(() => c.addToWatchlist(meta))}>
            <BookmarkPlus size={18} aria-hidden /> Rewatch list
          </button>
        )}
      </div>

      {meta.tagline && <p className="tagline">“{meta.tagline}”</p>}
      {meta.overview ? <p className="overview">{meta.overview}</p> : <p className="muted">No synopsis available.</p>}

      <h3 className="section-title">Our ratings</h3>
      <div className="rating-cards">
        <RatingCard member={me} rating={myRating} meta={meta} editable />
        {partner ? (
          <RatingCard member={partner} rating={partnerRating} meta={meta} editable={false} />
        ) : (
          <p className="muted">Your partner’s rating will appear here once they join.</p>
        )}
      </div>

      {watches.length > 0 && (
        <>
          <h3 className="section-title">Watch history</h3>
          <ul className="watch-history">
            {watches.map((w) => (
              <WatchRow key={w.id} w={w} />
            ))}
          </ul>
        </>
      )}

      <WatchDialog open={watchOpen} onClose={() => setWatchOpen(false)} meta={meta} />
      {entry && (
        <ConfirmDialog
          open={confirmRemove}
          onClose={() => setConfirmRemove(false)}
          title="Remove from watchlist?"
          body={`“${meta.title}” will leave the shared watchlist for both of you. Ratings and watch history are kept.`}
          confirmLabel="Remove"
          danger
          onConfirm={() => void run(() => c.removeFromWatchlist(entry.id))}
        />
      )}
    </>
  )
}

function WatchRow({ w }: { w: WatchedRecord }) {
  const c = useCollection()
  const { memberById } = useSession()
  const [editing, setEditing] = useState(false)
  const [date, setDate] = useState(w.watchedOn ?? '')
  const [confirm, setConfirm] = useState(false)
  const who = memberById(w.addedBy)
  return (
    <li className="watch-row">
      <Clock size={16} aria-hidden />
      {editing ? (
        <>
          <input type="date" value={date} max={todayISO()} onChange={(e) => setDate(e.target.value)} aria-label="Watch date (leave empty if you don't remember)" />
          <button
            className="btn small primary"
            disabled={!c.online}
            onClick={async () => {
              if (await c.updateWatched(w.id, date || null)) setEditing(false)
            }}
          >
            Save
          </button>
          <button className="btn small ghost" onClick={() => setEditing(false)}>
            Cancel
          </button>
        </>
      ) : (
        <>
          <span className={`watch-date ${w.watchedOn ? '' : 'muted'}`}>{w.watchedOn ? formatDate(w.watchedOn) : 'Date not recorded'}</span>
          {who && (
            <span className="watch-who">
              <PixelAvatar avatar={who.avatar} size={20} /> logged by {who.displayName}
            </span>
          )}
          <span className="spacer" />
          <button className="icon-btn" aria-label="Change date" onClick={() => setEditing(true)} disabled={!c.online}>
            <Pencil size={16} />
          </button>
          <button className="icon-btn" aria-label="Delete this viewing" onClick={() => setConfirm(true)} disabled={!c.online}>
            <Trash2 size={16} />
          </button>
        </>
      )}
      <ConfirmDialog
        open={confirm}
        onClose={() => setConfirm(false)}
        title="Delete this viewing?"
        body={`This viewing (${watchedLabel(w.watchedOn)}) will be removed from your shared history. Ratings are kept.`}
        confirmLabel="Delete"
        danger
        onConfirm={() => void c.deleteWatched(w.id)}
      />
    </li>
  )
}

type WhenChoice = 'today' | 'yesterday' | 'date' | 'unknown'

/** Records a viewing. Works for tonight's movie and for ones watched long ago. */
export function WatchDialog({ open, onClose, meta }: { open: boolean; onClose(): void; meta: MovieMeta }) {
  const c = useCollection()
  const stored = c.movieByTmdb(meta.tmdbId)
  const onList = stored ? !!c.watchlistEntry(stored.id) : false
  const [when, setWhen] = useState<WhenChoice>('today')
  const [date, setDate] = useState(todayISO())
  const [busy, setBusy] = useState(false)
  useEffect(() => {
    if (open) {
      setWhen('today')
      setDate(todayISO())
    }
  }, [open])

  const value: string | null = when === 'today' ? todayISO() : when === 'yesterday' ? daysAgoISO(1) : when === 'date' ? date || null : null
  const choices: [WhenChoice, string][] = [
    ['today', 'Today'],
    ['yesterday', 'Yesterday'],
    ['date', 'Pick a date'],
    ['unknown', 'Don’t remember'],
  ]

  return (
    <Dialog open={open} onClose={onClose} title="When did you watch it?" className="dialog-small">
      <p className="dialog-text">
        “{meta.title}” goes into your shared history{onList ? ' and comes off the watchlist' : ''}.
      </p>
      <div className="when-choices" role="radiogroup" aria-label="When">
        {choices.map(([k, label]) => (
          <button key={k} type="button" role="radio" aria-checked={when === k} className={`when-chip ${when === k ? 'on' : ''}`} onClick={() => setWhen(k)}>
            {label}
          </button>
        ))}
      </div>
      {when === 'date' && (
        <label className="field">
          <span>Watched on</span>
          <input type="date" value={date} max={todayISO()} onChange={(e) => setDate(e.target.value)} autoFocus />
        </label>
      )}
      {when === 'unknown' && <p className="muted small">It’ll be saved without a date. You can add one later from the movie’s watch history.</p>}
      <div className="row-end">
        <button className="btn ghost" onClick={onClose}>
          Cancel
        </button>
        <button
          className="btn primary"
          disabled={(when === 'date' && !date) || busy || !c.online}
          onClick={async () => {
            setBusy(true)
            const ok = await c.markWatched(meta, value)
            setBusy(false)
            if (ok) onClose()
          }}
        >
          {busy ? 'Saving…' : 'Save'}
        </button>
      </div>
    </Dialog>
  )
}
