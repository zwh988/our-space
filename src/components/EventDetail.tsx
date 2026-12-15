import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowLeft, Bell, CalendarDays, Clock, Heart, MapPin, Pencil, Repeat, Trash2, X } from 'lucide-react'
import type { CalendarEvent } from '../lib/types'
import { categoryOf, dateRangeLabel, eventRepeatLabel, nextOccurrence, reminderLabel, timeLabel } from '../lib/calendar'
import { formatDate, todayISO } from '../lib/format'
import { useCalendar } from '../state/Calendar'
import { useDates } from '../state/Dates'
import { useSession } from '../state/Session'
import { ConfirmDialog } from './Dialog'
import { PixelAvatar } from './PixelAvatar'
import { CalendarArt } from './Illustrations'
import { EventDialog } from './EventForm'

/** Maps search for a free-text location (no API call). */
const mapsSearch = (q: string) => {
  const u = new URL('https://www.google.com/maps/search/')
  u.searchParams.set('api', '1')
  u.searchParams.set('query', q)
  return u.toString()
}

/** Event detail: a side panel on wide screens, a full-screen sheet on narrow ones (CSS). */
export function EventDetail({ eventId, onClose }: { eventId: string; onClose(): void }) {
  const cal = useCalendar()
  const event = cal.event(eventId)

  useEffect(() => {
    // Escape closes the detail, unless a dialog is open on top of it: then Escape is the dialog's.
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && !document.querySelector('dialog[open]') && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  return (
    <aside className="detail" aria-label="Event details">
      <div className="detail-bar">
        <button className="icon-btn detail-back" onClick={onClose} aria-label="Back">
          <ArrowLeft size={22} />
        </button>
        <span className="detail-bar-title">{event?.title ?? ''}</span>
        <button className="icon-btn detail-close" onClick={onClose} aria-label="Close details">
          <X size={22} />
        </button>
      </div>
      <div className="detail-scroll">
        {event ? (
          <EventBody key={event.id} event={event} onGone={onClose} />
        ) : (
          <div className="empty-state">
            <div className="empty-art">
              <CalendarArt label="" />
            </div>
            <h3>{cal.loaded ? 'This event isn’t on the calendar any more' : 'Loading…'}</h3>
          </div>
        )}
      </div>
    </aside>
  )
}

function EventBody({ event, onGone }: { event: CalendarEvent; onGone(): void }) {
  const cal = useCalendar()
  const dates = useDates()
  const { memberById, user } = useSession()
  const [editOpen, setEditOpen] = useState(false)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const today = todayISO()
  const cat = categoryOf(event.category)
  const forWhom = memberById(event.forUser)
  const idea = event.dateIdeaId ? dates.idea(event.dateIdeaId) : undefined
  const ideaDone = idea ? dates.completions(idea.id).length > 0 : false
  // For a repeat, show the next time it's on; otherwise the event's own dates.
  const lastDay = event.endsOn ?? event.startsOn
  const occ = event.repeatUnit ? nextOccurrence(event, today) : { event, start: event.startsOn, end: lastDay }
  const past = !event.repeatUnit && lastDay < today
  const name = (id: string | null) => {
    const m = memberById(id)
    return m ? (m.userId === user?.id ? 'you' : m.displayName) : 'someone'
  }

  return (
    <>
      <div className="place-hero place-hero-empty">
        <CalendarArt label="" />
      </div>

      <div className="detail-head no-poster">
        <h2>{event.title}</h2>
        <p className="detail-meta">
          <span className="cat-dot" style={{ background: cat.color }} aria-hidden /> {cat.label}
        </p>
      </div>

      <div className="detail-status">
        {occ ? (
          <span className={`status-pill ${past ? 'status-watched' : 'status-list'}`}>
            <CalendarDays size={16} aria-hidden /> {event.repeatUnit ? 'Next: ' : ''}
            {dateRangeLabel(occ.start, occ.end, today)}
          </span>
        ) : (
          <span className="status-pill status-watched">
            <Repeat size={16} aria-hidden /> Repeat ended {event.repeatUntil ? formatDate(event.repeatUntil) : ''}
          </span>
        )}
      </div>

      <div className="detail-actions">
        <Link className="btn" to={`/together/calendar?day=${occ?.start ?? event.startsOn}&month=${(occ?.start ?? event.startsOn).slice(0, 7)}&e=${encodeURIComponent(event.id)}`} replace>
          <CalendarDays size={18} aria-hidden /> Show on calendar
        </Link>
        <button className="btn ghost" disabled={!cal.online} onClick={() => setEditOpen(true)}>
          <Pencil size={18} aria-hidden /> Edit
        </button>
      </div>

      <dl className="task-facts">
        <dt>When</dt>
        <dd>
          <Clock size={16} aria-hidden /> {occ ? timeLabel(occ) : event.startTime ?? 'All day'}
        </dd>
        {event.repeatUnit && (
          <>
            <dt>Repeats</dt>
            <dd>
              <Repeat size={16} aria-hidden /> {eventRepeatLabel(event)}, from {formatDate(event.startsOn)}
            </dd>
          </>
        )}
        {reminderLabel(event) && (
          <>
            <dt>Reminder</dt>
            <dd>
              <Bell size={16} aria-hidden /> {reminderLabel(event)}
            </dd>
          </>
        )}
        {event.location && (
          <>
            <dt>Where</dt>
            <dd>
              <MapPin size={16} aria-hidden />
              <a href={mapsSearch(event.location)} target="_blank" rel="noopener noreferrer">
                {event.location}
              </a>
            </dd>
          </>
        )}
        <dt>For</dt>
        <dd>
          {forWhom ? (
            <>
              <PixelAvatar avatar={forWhom.avatar} size={20} /> {forWhom.userId === user?.id ? `You (${forWhom.displayName})` : forWhom.displayName}
            </>
          ) : (
            'Both of us'
          )}
        </dd>
        {idea && (
          <>
            <dt>Date idea</dt>
            <dd>
              <Heart size={16} aria-hidden />
              <Link to={`/together/dates/${ideaDone ? 'done' : 'jar'}?d=${encodeURIComponent(idea.id)}`}>{idea.title}</Link>
            </dd>
          </>
        )}
        <dt>Added</dt>
        <dd>
          by {name(event.addedBy)}, {formatDate(event.createdAt)}
        </dd>
      </dl>

      {event.notes && <p className="overview place-notes">{event.notes}</p>}

      <div className="detail-danger">
        <button className="btn ghost danger-text" disabled={!cal.online} onClick={() => setConfirmDelete(true)}>
          <Trash2 size={16} aria-hidden /> Delete this event
        </button>
      </div>

      <EventDialog open={editOpen} onClose={() => setEditOpen(false)} event={event} />
      <ConfirmDialog
        open={confirmDelete}
        onClose={() => setConfirmDelete(false)}
        title="Delete this event?"
        body={`“${event.title}” will be removed from the calendar for both of you${event.repeatUnit ? ', every time it repeats' : ''}. This can’t be undone.`}
        confirmLabel="Delete"
        danger
        onConfirm={async () => {
          if (await cal.deleteEvent(event)) onGone()
        }}
      />
    </>
  )
}
