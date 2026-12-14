import { useState } from 'react'
import type { CalendarEvent, CalendarEventInput, EventReminder, EventRepeat } from '../lib/types'
import { CATEGORIES, eventRepeatWord } from '../lib/calendar'
import { todayISO } from '../lib/format'
import { useCalendar } from '../state/Calendar'
import { useSession } from '../state/Session'
import { Dialog, useOnOpen } from './Dialog'

const REPEAT_NAMES: Record<EventRepeat, string> = { week: 'Weekly', month: 'Monthly', year: 'Yearly' }

function blank(startsOn: string): CalendarEventInput {
  return {
    title: '',
    notes: null,
    location: null,
    startsOn,
    endsOn: null,
    startTime: null,
    endTime: null,
    category: 'us',
    forUser: null,
    repeatUnit: null,
    repeatEvery: 1,
    repeatUntil: null,
    dateIdeaId: null,
    reminderMinutes: 60,
  }
}

/** What's wrong with the form, if anything (shown under the fields). */
export function eventProblem(f: CalendarEventInput, multiDay: boolean, timed: boolean): string | null {
  if (!f.title.trim()) return 'Give it a title.'
  if (!f.startsOn) return 'Pick a date.'
  if (timed && !f.startTime) return 'Pick a start time, or make it all day.'
  if (multiDay && (!f.endsOn || f.endsOn < f.startsOn)) return 'The end date can’t be before the start.'
  if (timed && f.endTime && f.startTime && !(multiDay && f.endsOn && f.endsOn > f.startsOn) && f.endTime < f.startTime) return 'The end time can’t be before the start time.'
  if (f.repeatUnit && f.repeatUntil && f.repeatUntil < f.startsOn) return 'The repeat can’t end before it starts.'
  return null
}

/**
 * Add or edit an event. `initial` prefills a new one (a tapped day, or "Plan it" from a date idea).
 */
export function EventDialog({
  open,
  onClose,
  event,
  initial,
  onAdded,
}: {
  open: boolean
  onClose(): void
  event?: CalendarEvent
  initial?: Partial<CalendarEventInput>
  onAdded?(eventId: string): void
}) {
  const cal = useCalendar()
  const { me, partner } = useSession()
  const start = (): CalendarEventInput => event ?? { ...blank(todayISO()), ...initial }
  const [form, setForm] = useState<CalendarEventInput>(start)
  const [timed, setTimed] = useState(false)
  const [multiDay, setMultiDay] = useState(false)
  const [busy, setBusy] = useState(false)

  useOnOpen(open, () => {
    const f = start()
    setForm(f)
    setTimed(!!f.startTime)
    setMultiDay(!!f.endsOn && f.endsOn !== f.startsOn)
  })

  const set = (patch: Partial<CalendarEventInput>) => setForm((prev) => ({ ...prev, ...patch }))
  const every = Math.min(99, Math.max(1, Math.round(form.repeatEvery) || 1))
  const problem = eventProblem(form, multiDay, timed)

  const save = async () => {
    const input: CalendarEventInput = {
      ...form,
      title: form.title.trim(),
      notes: form.notes?.trim() || null,
      location: form.location?.trim() || null,
      endsOn: multiDay ? form.endsOn : null,
      startTime: timed ? form.startTime : null,
      endTime: timed ? form.endTime || null : null,
      repeatEvery: form.repeatUnit ? every : 1,
      repeatUntil: form.repeatUnit ? form.repeatUntil || null : null,
    }
    setBusy(true)
    if (event) {
      const ok = await cal.updateEvent(event.id, input)
      setBusy(false)
      if (ok) onClose()
    } else {
      const id = await cal.addEvent(input)
      setBusy(false)
      if (id) {
        onClose()
        onAdded?.(id)
      }
    }
  }

  const forChoices: [string | null, string][] = [[null, 'Both of us']]
  if (me) forChoices.push([me.userId, 'Me'])
  if (partner) forChoices.push([partner.userId, partner.displayName])

  return (
    <Dialog open={open} onClose={onClose} title={event ? 'Edit event' : 'Add an event'} className="dialog-place">
      <div className="place-form">
        <div className="place-fields">
          <label className="field">
            <span>Event</span>
            <input value={form.title} onChange={(e) => set({ title: e.target.value })} maxLength={200} required placeholder="e.g. Dinner with Mia" />
          </label>

          <div className="event-when">
            <label className="field">
              <span>{multiDay ? 'Starts' : 'Date'}</span>
              <input type="date" value={form.startsOn} onChange={(e) => set({ startsOn: e.target.value })} required />
            </label>
            {multiDay && (
              <label className="field">
                <span>Ends</span>
                <input type="date" value={form.endsOn ?? ''} min={form.startsOn} onChange={(e) => set({ endsOn: e.target.value || null })} />
              </label>
            )}
          </div>
          <div className="check-pair">
            <label className="check-row">
              <input type="checkbox" checked={!timed} onChange={(e) => setTimed(!e.target.checked)} />
              <span>All day</span>
            </label>
            <label className="check-row">
              <input
                type="checkbox"
                checked={multiDay}
                onChange={(e) => {
                  setMultiDay(e.target.checked)
                  if (e.target.checked && !form.endsOn) set({ endsOn: form.startsOn })
                }}
              />
              <span>Over several days</span>
            </label>
          </div>
          {timed && (
            <div className="event-when">
              <label className="field">
                <span>From</span>
                <input type="time" value={form.startTime ?? ''} onChange={(e) => set({ startTime: e.target.value || null })} />
              </label>
              <label className="field">
                <span>To (optional)</span>
                <input type="time" value={form.endTime ?? ''} onChange={(e) => set({ endTime: e.target.value || null })} />
              </label>
            </div>
          )}

          <div className="field">
            <span>Category</span>
            <div className="chip-row" role="radiogroup" aria-label="Category">
              {CATEGORIES.map((c) => (
                <button
                  key={c.key}
                  type="button"
                  role="radio"
                  aria-checked={form.category === c.key}
                  className={`when-chip cat-chip ${form.category === c.key ? 'on' : ''}`}
                  onClick={() => set({ category: c.key })}
                >
                  <span className="cat-dot" style={{ background: c.color }} aria-hidden /> {c.label}
                </button>
              ))}
            </div>
          </div>

          <div className="field">
            <span>For</span>
            <div className="chip-row" role="radiogroup" aria-label="Who it’s for">
              {forChoices.map(([id, text]) => (
                <button key={id ?? 'both'} type="button" role="radio" aria-checked={form.forUser === id} className={`when-chip ${form.forUser === id ? 'on' : ''}`} onClick={() => set({ forUser: id })}>
                  {text}
                </button>
              ))}
            </div>
          </div>

          <div className="field">
            <span>Repeat</span>
            <div className="repeat-row">
              <select aria-label="Repeat" value={form.repeatUnit ?? ''} onChange={(e) => set({ repeatUnit: (e.target.value || null) as EventRepeat | null })}>
                <option value="">Doesn’t repeat</option>
                {(Object.keys(REPEAT_NAMES) as EventRepeat[]).map((u) => (
                  <option key={u} value={u}>
                    {REPEAT_NAMES[u]}
                  </option>
                ))}
              </select>
              {form.repeatUnit && (
                <label className="repeat-every">
                  <span>every</span>
                  <input
                    type="number"
                    inputMode="numeric"
                    min={1}
                    max={99}
                    value={form.repeatEvery}
                    onChange={(e) => set({ repeatEvery: Number(e.target.value) })}
                    aria-label={`Number of ${eventRepeatWord(form.repeatUnit, 2)}`}
                  />
                  <span>{eventRepeatWord(form.repeatUnit, every)}</span>
                </label>
              )}
            </div>
            {form.repeatUnit && (
              <label className="field">
                <span>Until (optional)</span>
                <input type="date" value={form.repeatUntil ?? ''} min={form.startsOn} onChange={(e) => set({ repeatUntil: e.target.value || null })} />
              </label>
            )}
          </div>

          <label className="field">
            <span>Reminder</span>
            {timed ? (
              <select value={form.reminderMinutes ?? ''} onChange={(e) => set({ reminderMinutes: e.target.value === '' ? null : (Number(e.target.value) as EventReminder) })}>
                <option value="">No reminder</option>
                <option value="0">When it starts</option>
                <option value="15">15 minutes before</option>
                <option value="60">1 hour before</option>
                <option value="1440">1 day before</option>
              </select>
            ) : (
              <select
                value={form.reminderMinutes === null ? '' : form.reminderMinutes === 1440 ? '1440' : '0'}
                onChange={(e) => set({ reminderMinutes: e.target.value === '' ? null : (Number(e.target.value) as EventReminder) })}
              >
                <option value="">No reminder</option>
                <option value="0">The morning of</option>
                <option value="1440">The morning before</option>
              </select>
            )}
          </label>
          <label className="field">
            <span>Where (optional)</span>
            <input value={form.location ?? ''} onChange={(e) => set({ location: e.target.value || null })} maxLength={200} placeholder="An address or a place name" />
          </label>
          <label className="field">
            <span>Notes (optional)</span>
            <textarea value={form.notes ?? ''} onChange={(e) => set({ notes: e.target.value || null })} rows={2} maxLength={2000} placeholder="What to bring, booking numbers…" />
          </label>
          {problem && form.title.trim() && <small className="form-error">{problem}</small>}
        </div>
        <div className="row-end">
          <button className="btn ghost" onClick={onClose} disabled={busy}>
            Cancel
          </button>
          <button className="btn primary" onClick={() => void save()} disabled={busy || !!problem || !cal.online}>
            {busy ? 'Saving…' : event ? 'Save' : 'Add event'}
          </button>
        </div>
      </div>
    </Dialog>
  )
}
