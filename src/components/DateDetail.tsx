import { useEffect, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { ArrowLeft, CalendarCheck, CalendarPlus, Clock, ExternalLink, Heart, Pencil, RotateCcw, Trash2, UtensilsCrossed, X } from 'lucide-react'
import type { DateCompletion, DateIdea } from '../lib/types'
import { formatDate, todayISO, watchedLabel } from '../lib/format'
import { hostOf, ideaMeta } from '../lib/dates'
import { useDates } from '../state/Dates'
import { useFood } from '../state/Food'
import { useSession } from '../state/Session'
import { ConfirmDialog, Dialog, useOnOpen } from './Dialog'
import { PixelAvatar } from './PixelAvatar'
import { JarArt } from './Illustrations'
import { EditIdeaDialog } from './IdeaForm'
import { PhotoRatingCard } from './PhotoRatingCard'
import { useWhen, WhenPicker } from './WhenPicker'
import { EventDialog } from './EventForm'
import { useCalendar } from '../state/Calendar'
import { dateRangeLabel, nextOccurrence, timeLabel } from '../lib/calendar'

/** Date idea detail: a side panel on wide screens, a full-screen sheet on narrow ones (CSS). */
export function DateDetail({ ideaId, onClose }: { ideaId: string; onClose(): void }) {
  const dates = useDates()
  const idea = dates.idea(ideaId)

  useEffect(() => {
    // Escape closes the detail, unless a dialog is open on top of it: then Escape is the dialog's.
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && !document.querySelector('dialog[open]') && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  return (
    <aside className="detail" aria-label="Date idea details">
      <div className="detail-bar">
        <button className="icon-btn detail-back" onClick={onClose} aria-label="Back">
          <ArrowLeft size={22} />
        </button>
        <span className="detail-bar-title">{idea?.title ?? ''}</span>
        <button className="icon-btn detail-close" onClick={onClose} aria-label="Close details">
          <X size={22} />
        </button>
      </div>
      <div className="detail-scroll">
        {idea ? (
          <IdeaBody key={idea.id} idea={idea} onGone={onClose} />
        ) : (
          <div className="empty-state">
            <div className="empty-art">
              <JarArt />
            </div>
            <h3>{dates.loaded ? 'This idea isn’t in your jar any more' : 'Loading…'}</h3>
          </div>
        )}
      </div>
    </aside>
  )
}

function IdeaBody({ idea, onGone }: { idea: DateIdea; onGone(): void }) {
  const dates = useDates()
  const food = useFood()
  const { me, partner, memberById, user } = useSession()
  const done = dates.completions(idea.id)
  const ratings = dates.ratings(idea.id)
  const myRating = ratings.find((r) => r.userId === user?.id)
  const partnerRating = partner ? ratings.find((r) => r.userId === partner.userId) : undefined
  const place = idea.foodPlaceId ? food.place(idea.foodPlaceId) : undefined
  const placeVisited = place ? food.visits(place.id).length > 0 : false
  const [doneOpen, setDoneOpen] = useState(false)
  const [editOpen, setEditOpen] = useState(false)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [planOpen, setPlanOpen] = useState(false)
  const adder = memberById(idea.addedBy)
  const cal = useCalendar()
  const today = todayISO()
  // Planned in the calendar: the next time it's on, and a past one-off plan with no "we did this" since.
  const plans = cal.eventsForIdea(idea.id)
  const upcoming = plans
    .map((e) => nextOccurrence(e, today))
    .filter((o) => o !== null)
    .sort((a, b) => a.start.localeCompare(b.start))[0]
  const lastDone = done.map((c) => c.doneOn).filter((d): d is string => !!d).sort().pop() ?? null
  const unconfirmed = plans
    .filter((e) => !e.repeatUnit && e.startsOn <= today && (!lastDone || lastDone < e.startsOn))
    .sort((a, b) => b.startsOn.localeCompare(a.startsOn))[0]

  // Keep the list behind the detail on the idea's own tab: the first "we did this" moves it to Done.
  const { pathname } = useLocation()
  const navigate = useNavigate()
  const isDone = done.length > 0
  useEffect(() => {
    const tab = pathname.endsWith('/done') ? 'done' : pathname.endsWith('/jar') ? 'jar' : null
    const want = isDone ? 'done' : 'jar'
    if (tab && tab !== want) navigate(`/together/dates/${want}?d=${encodeURIComponent(idea.id)}`, { replace: true })
  }, [isDone, pathname, navigate, idea.id])

  const meta = ideaMeta(idea)
  const actions = {
    save: (tier: Parameters<typeof dates.saveRating>[1], review: string | null, keep: string[], fresh: Blob[]) => dates.saveRating(idea.id, tier, review, keep, fresh),
    clear: () => dates.deleteRating(idea.id),
  }
  const cardProps = {
    subject: idea.title,
    bucket: 'date-photos' as const,
    online: dates.online,
    actions,
    reviewPlaceholder: 'How did it go? Would you do it again?',
    clearBody: 'Your tier, review and photos for this date will be removed. Your partner’s rating stays.',
  }

  return (
    <>
      <div className="place-hero place-hero-empty">
        <JarArt label="" />
      </div>

      <div className="detail-head no-poster">
        <h2>{idea.title}</h2>
        {meta && <p className="detail-meta">{meta}</p>}
      </div>

      <div className="detail-status">
        {done.length === 0 ? (
          <span className="status-pill status-list">
            In the jar · added by {adder?.displayName ?? 'someone'} {formatDate(idea.createdAt)}
          </span>
        ) : (
          <span className="status-pill status-watched">
            <Heart size={16} aria-hidden /> Done {done.length > 1 ? `${done.length}×` : ''}
            {done[0].doneOn ? `${done.length > 1 ? ' · last ' : ' · '}${formatDate(done[0].doneOn)}` : ''}
          </span>
        )}
      </div>

      <div className="detail-actions">
        <button className="btn primary" disabled={!dates.online} onClick={() => setDoneOpen(true)}>
          {done.length ? <RotateCcw size={18} aria-hidden /> : <CalendarCheck size={18} aria-hidden />}
          {done.length ? 'We did it again' : 'We did this'}
        </button>
        {idea.link && (
          <a className="btn" href={idea.link} target="_blank" rel="noopener noreferrer">
            <ExternalLink size={18} aria-hidden /> {hostOf(idea.link)}
          </a>
        )}
        {place && (
          <Link className="btn" to={`/together/food/${placeVisited ? 'visited' : 'to-try'}?p=${encodeURIComponent(place.id)}`}>
            <UtensilsCrossed size={18} aria-hidden /> {place.name}
          </Link>
        )}
        <button className="btn" disabled={!cal.online} onClick={() => setPlanOpen(true)}>
          <CalendarPlus size={18} aria-hidden /> Plan it
        </button>
        <button className="btn ghost" disabled={!dates.online} onClick={() => setEditOpen(true)}>
          <Pencil size={18} aria-hidden /> Edit
        </button>
      </div>

      {unconfirmed && (
        <div className="idea-plan">
          <p>
            You planned this for <strong>{dateRangeLabel(unconfirmed.startsOn, unconfirmed.startsOn, today)}</strong>. Did you do it?
          </p>
          <button className="btn small primary" disabled={!dates.online} onClick={() => void dates.logDate(idea.id, unconfirmed.startsOn)}>
            <CalendarCheck size={16} aria-hidden /> We did it
          </button>
        </div>
      )}
      {upcoming && (!unconfirmed || upcoming.start > today) && (
        <div className="idea-plan">
          <p>
            Planned for <strong>{dateRangeLabel(upcoming.start, upcoming.end, today)}</strong>
            {upcoming.event.startTime ? `, ${timeLabel(upcoming)}` : ''}.
          </p>
          <Link className="btn small" to={`/together/calendar?day=${upcoming.start}&month=${upcoming.start.slice(0, 7)}&e=${encodeURIComponent(upcoming.event.id)}`}>
            Open in calendar
          </Link>
        </div>
      )}

      {idea.notes && <p className="overview place-notes">{idea.notes}</p>}

      {done.length > 0 ? (
        <>
          <h3 className="section-title">Our ratings</h3>
          <div className="rating-cards">
            <PhotoRatingCard member={me} rating={myRating} editable {...cardProps} />
            {partner ? (
              <PhotoRatingCard member={partner} rating={partnerRating} editable={false} {...cardProps} />
            ) : (
              <p className="muted">Your partner’s rating will appear here once they join.</p>
            )}
          </div>

          <h3 className="section-title">Times we did it</h3>
          <ul className="watch-history">
            {done.map((c) => (
              <DoneRow key={c.id} c={c} />
            ))}
          </ul>
        </>
      ) : (
        <p className="muted small">Once you’ve done it, you can each rate it and add photos.</p>
      )}

      <div className="detail-danger">
        <button className="btn ghost danger-text" disabled={!dates.online} onClick={() => setConfirmDelete(true)}>
          <Trash2 size={16} aria-hidden /> Remove this idea
        </button>
      </div>

      <DoneDialog open={doneOpen} onClose={() => setDoneOpen(false)} idea={idea} />
      <EditIdeaDialog open={editOpen} onClose={() => setEditOpen(false)} idea={idea} />
      <EventDialog
        open={planOpen}
        onClose={() => setPlanOpen(false)}
        initial={{ title: idea.title, dateIdeaId: idea.id, startsOn: today, location: place ? [place.name, place.area].filter(Boolean).join(', ') : null }}
      />
      <ConfirmDialog
        open={confirmDelete}
        onClose={() => setConfirmDelete(false)}
        title="Remove this idea?"
        body={`“${idea.title}” will be removed for both of you, with every time you did it and both your ratings, reviews and photos. This can’t be undone.`}
        confirmLabel="Remove"
        danger
        onConfirm={async () => {
          if (await dates.deleteIdea(idea)) onGone()
        }}
      />
    </>
  )
}

function DoneRow({ c }: { c: DateCompletion }) {
  const dates = useDates()
  const { memberById } = useSession()
  const [editing, setEditing] = useState(false)
  const [date, setDate] = useState(c.doneOn ?? '')
  const [confirm, setConfirm] = useState(false)
  const who = memberById(c.addedBy)
  return (
    <li className="watch-row">
      <Clock size={16} aria-hidden />
      {editing ? (
        <>
          <input type="date" value={date} max={todayISO()} onChange={(e) => setDate(e.target.value)} aria-label="Date (leave empty if you don't remember)" />
          <button
            className="btn small primary"
            disabled={!dates.online}
            onClick={async () => {
              if (await dates.updateDone(c.id, date || null)) setEditing(false)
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
          <span className={`watch-date ${c.doneOn ? '' : 'muted'}`}>{c.doneOn ? formatDate(c.doneOn) : 'Date not recorded'}</span>
          {who && (
            <span className="watch-who">
              <PixelAvatar avatar={who.avatar} size={20} /> logged by {who.displayName}
            </span>
          )}
          <span className="spacer" />
          <button className="icon-btn" aria-label="Change date" onClick={() => setEditing(true)} disabled={!dates.online}>
            <Pencil size={16} />
          </button>
          <button className="icon-btn" aria-label="Delete this time" onClick={() => setConfirm(true)} disabled={!dates.online}>
            <Trash2 size={16} />
          </button>
        </>
      )}
      <ConfirmDialog
        open={confirm}
        onClose={() => setConfirm(false)}
        title="Delete this time?"
        body={`This entry (${watchedLabel(c.doneOn)}) will be removed. Ratings are kept.`}
        confirmLabel="Delete"
        danger
        onConfirm={() => void dates.deleteDone(c.id)}
      />
    </li>
  )
}

function DoneDialog({ open, onClose, idea }: { open: boolean; onClose(): void; idea: DateIdea }) {
  const dates = useDates()
  const when = useWhen()
  const [busy, setBusy] = useState(false)
  useOnOpen(open, when.reset)
  return (
    <Dialog open={open} onClose={onClose} title="When did you do it?" className="dialog-small">
      <p className="dialog-text">“{idea.title}” moves to Done, where you can both rate it.</p>
      <WhenPicker w={when} label="Done on" />
      <div className="row-end">
        <button className="btn ghost" onClick={onClose}>
          Cancel
        </button>
        <button
          className="btn primary"
          disabled={!when.valid || busy || !dates.online}
          onClick={async () => {
            setBusy(true)
            const ok = await dates.logDate(idea.id, when.value)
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
