import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowLeft, CalendarDays, Clapperboard, Heart, Link2, Pencil, Star, Trash2, UtensilsCrossed, X } from 'lucide-react'
import type { Memory, MemoryLink } from '../lib/types'
import { formatDate, todayISO } from '../lib/format'
import { anniversaryYears, sinceLabel, yearsAgoLabel } from '../lib/memories'
import { useCalendar } from '../state/Calendar'
import { useCollection } from '../state/Collection'
import { useDates } from '../state/Dates'
import { useFood } from '../state/Food'
import { useMemories } from '../state/Memories'
import { useSession } from '../state/Session'
import { ConfirmDialog } from './Dialog'
import { AlbumArt } from './Illustrations'
import { MemoryDialog } from './MemoryForm'
import { PhotoViewer, StoredPhoto } from './Photos'

/** Memory detail: a side panel on wide screens, a full-screen sheet on narrow ones (CSS). */
export function MemoryDetail({ memoryId, onClose }: { memoryId: string; onClose(): void }) {
  const mem = useMemories()
  const memory = mem.memory(memoryId)

  useEffect(() => {
    // Escape closes the detail, unless a dialog is open on top of it: then Escape is the dialog's.
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && !document.querySelector('dialog[open]') && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  return (
    <aside className="detail" aria-label="Memory details">
      <div className="detail-bar">
        <button className="icon-btn detail-back" onClick={onClose} aria-label="Back">
          <ArrowLeft size={22} />
        </button>
        <span className="detail-bar-title">{memory?.title ?? ''}</span>
        <button className="icon-btn detail-close" onClick={onClose} aria-label="Close details">
          <X size={22} />
        </button>
      </div>
      <div className="detail-scroll">
        {memory ? (
          <MemoryBody key={memory.id} memory={memory} onGone={onClose} />
        ) : (
          <div className="empty-state">
            <div className="empty-art">
              <AlbumArt label="" />
            </div>
            <h3>{mem.loaded ? 'This memory isn’t here any more' : 'Loading…'}</h3>
          </div>
        )}
      </div>
    </aside>
  )
}

function MemoryBody({ memory, onGone }: { memory: Memory; onGone(): void }) {
  const mem = useMemories()
  const { memberById } = useSession()
  const [editOpen, setEditOpen] = useState(false)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [viewing, setViewing] = useState<string | null>(null)
  const today = todayISO()
  const adder = memberById(memory.addedBy)
  const years = memory.happenedOn ? anniversaryYears(memory.happenedOn, today) : null
  const [first, ...rest] = memory.photos

  return (
    <>
      {first ? (
        <div className="memory-hero">
          <StoredPhoto bucket="memory-photos" path={first} alt={`${memory.title}, photo 1`} onClick={setViewing} className="memory-hero-photo" />
        </div>
      ) : (
        <div className="place-hero place-hero-empty">
          <AlbumArt label="" />
        </div>
      )}

      <div className="detail-head no-poster">
        <h2>{memory.title}</h2>
        <p className="detail-meta">
          {memory.happenedOn ? (
            <>
              <CalendarDays size={16} aria-hidden /> {formatDate(memory.happenedOn, { weekday: 'short', day: 'numeric', month: 'long', year: 'numeric' })} ·{' '}
              {sinceLabel(memory.happenedOn, today)}
            </>
          ) : (
            'Date not recorded'
          )}
        </p>
      </div>

      {(memory.milestone || years) && (
        <div className="detail-status">
          {memory.milestone && (
            <span className="status-pill status-list">
              <Star size={16} aria-hidden /> Milestone
            </span>
          )}
          {years && (
            <span className="status-pill status-watched">
              <Heart size={16} aria-hidden /> {yearsAgoLabel(years)}
            </span>
          )}
        </div>
      )}

      <div className="detail-actions">
        <button className="btn" disabled={!mem.online} onClick={() => setEditOpen(true)}>
          <Pencil size={18} aria-hidden /> Edit
        </button>
        <button className="btn ghost danger-text" disabled={!mem.online} onClick={() => setConfirmDelete(true)}>
          <Trash2 size={18} aria-hidden /> Delete
        </button>
      </div>

      {memory.note && <p className="memory-note">{memory.note}</p>}

      {rest.length > 0 && (
        <div className="review-photos memory-photos">
          {rest.map((p, i) => (
            <StoredPhoto key={p} bucket="memory-photos" path={p} alt={`${memory.title}, photo ${i + 2}`} onClick={setViewing} />
          ))}
        </div>
      )}

      <dl className="task-facts">
        {memory.link && (
          <>
            <dt>Goes with</dt>
            <dd>
              <LinkedThing link={memory.link} />
            </dd>
          </>
        )}
        <dt>Added by</dt>
        <dd>
          {adder?.displayName ?? 'Someone'} · {formatDate(memory.createdAt)}
        </dd>
      </dl>

      <PhotoViewer url={viewing} onClose={() => setViewing(null)} caption={memory.title} />
      <MemoryDialog open={editOpen} memory={memory} onClose={() => setEditOpen(false)} />
      <ConfirmDialog
        open={confirmDelete}
        title={`Delete “${memory.title}”?`}
        body={memory.photos.length ? `Its ${memory.photos.length === 1 ? 'photo' : `${memory.photos.length} photos`} will be deleted too.` : 'This can’t be undone.'}
        confirmLabel="Delete"
        danger
        onClose={() => setConfirmDelete(false)}
        onConfirm={async () => {
          if (await mem.remove(memory)) onGone()
        }}
      />
    </>
  )
}

/** The movie, place, date idea or event a memory goes with, as a link to it. */
function LinkedThing({ link }: { link: MemoryLink }) {
  const c = useCollection()
  const food = useFood()
  const dates = useDates()
  const cal = useCalendar()
  if (link.kind === 'movie') {
    const m = c.data.movies.find((x) => x.id === link.id)
    if (!m) return <span className="muted">A title that was removed</span>
    return (
      <Link to={`/${m.kind === 'tv' ? 'series' : 'movies'}/watched?m=${m.tmdbId}`}>
        <Clapperboard size={16} aria-hidden /> {m.title}
      </Link>
    )
  }
  if (link.kind === 'food') {
    const p = food.place(link.id)
    if (!p) return <span className="muted">A place that was removed</span>
    return (
      <Link to={`/together/food/visited?p=${encodeURIComponent(p.id)}`}>
        <UtensilsCrossed size={16} aria-hidden /> {p.name}
      </Link>
    )
  }
  if (link.kind === 'date') {
    const i = dates.data.ideas.find((x) => x.id === link.id)
    if (!i) return <span className="muted">A date idea that was removed</span>
    return (
      <Link to={`/together/dates/done?d=${encodeURIComponent(i.id)}`}>
        <Heart size={16} aria-hidden /> {i.title}
      </Link>
    )
  }
  const e = cal.data.events.find((x) => x.id === link.id)
  if (!e) return <span className="muted">An event that was removed</span>
  return (
    <Link to={`/together/calendar?day=${e.startsOn}&month=${e.startsOn.slice(0, 7)}&e=${encodeURIComponent(e.id)}`}>
      <Link2 size={16} aria-hidden /> {e.title} · {formatDate(e.startsOn)}
    </Link>
  )
}
