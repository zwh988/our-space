import { addDaysISO, addMonthsISO, daysBetween } from './days'
import { formatDate } from './format'
import type { CalendarEvent, EventCategory, EventRepeat } from './types'

/** One showing of an event: its own start and end dates (a repeat's later occurrences are shifted copies). */
export interface Occurrence {
  event: CalendarEvent
  start: string
  end: string
}

export const CATEGORIES: { key: EventCategory; label: string; color: string }[] = [
  { key: 'us', label: 'Us', color: 'var(--pink)' },
  { key: 'family', label: 'Family & friends', color: 'var(--mint)' },
  { key: 'work', label: 'Work', color: 'var(--sky)' },
  { key: 'travel', label: 'Travel', color: 'var(--sun)' },
  { key: 'birthday', label: 'Birthdays', color: 'var(--tangerine)' },
]

export const categoryOf = (key: EventCategory) => CATEGORIES.find((c) => c.key === key) ?? CATEGORIES[0]

/** The start date of a repeat's k-th occurrence (k = 0 is the event itself). Months and years keep the start day, clamped. */
function nthStart(startsOn: string, unit: EventRepeat, every: number, k: number): string {
  if (unit === 'week') return addDaysISO(startsOn, 7 * every * k)
  return addMonthsISO(startsOn, k * every * (unit === 'month' ? 1 : 12))
}

/** Every occurrence of an event that overlaps the days `from`–`to` (inclusive), in order. */
export function occurrencesBetween(event: CalendarEvent, from: string, to: string): Occurrence[] {
  const length = event.endsOn ? daysBetween(event.startsOn, event.endsOn) : 0
  if (!event.repeatUnit) {
    const end = addDaysISO(event.startsOn, length)
    return event.startsOn <= to && end >= from ? [{ event, start: event.startsOn, end }] : []
  }
  const out: Occurrence[] = []
  // Skip ahead to just before the first occurrence that can reach `from`, then step. The longest month (31 days) and
  // year (366) keep the estimate on the early side, so no occurrence is skipped.
  const step = event.repeatEvery * (event.repeatUnit === 'week' ? 7 : event.repeatUnit === 'month' ? 31 : 366)
  let k = Math.max(0, Math.floor((daysBetween(event.startsOn, from) - length) / step) - 1)
  for (let guard = 0; guard < 5000; guard++, k++) {
    const start = nthStart(event.startsOn, event.repeatUnit, event.repeatEvery, k)
    if (start > to || (event.repeatUntil && start > event.repeatUntil)) break
    const end = addDaysISO(start, length)
    if (end >= from) out.push({ event, start, end })
  }
  return out
}

/** All-day events first, then by start time, then title. */
export function compareOccurrences(a: Occurrence, b: Occurrence): number {
  const ta = a.event.startTime ?? ''
  const tb = b.event.startTime ?? ''
  return ta.localeCompare(tb) || a.event.title.localeCompare(b.event.title)
}

/** Each day from `from` to `to` that has something on, with its occurrences in order. Multi-day events appear on every day. */
export function eventsByDay(events: CalendarEvent[], from: string, to: string): Map<string, Occurrence[]> {
  const days = new Map<string, Occurrence[]>()
  for (const e of events) {
    for (const o of occurrencesBetween(e, from, to)) {
      for (let d = o.start < from ? from : o.start; d <= o.end && d <= to; d = addDaysISO(d, 1)) {
        days.set(d, [...(days.get(d) ?? []), o])
      }
    }
  }
  for (const list of days.values()) list.sort(compareOccurrences)
  return days
}

/** The weeks shown for a month (Monday first), as whole weeks: 4 to 6 rows of 7 dates. */
export function monthGrid(month: string): string[] {
  const first = `${month}-01`
  const weekday = (new Date(first + 'T12:00:00Z').getUTCDay() + 6) % 7 // Monday = 0
  const start = addDaysISO(first, -weekday)
  const last = addDaysISO(addMonthsISO(first, 1), -1)
  const days: string[] = []
  for (let d = start; d <= last || days.length % 7 !== 0; d = addDaysISO(d, 1)) days.push(d)
  return days
}

export const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']

/** "YYYY-MM" of a date, and the month before / after. */
export const monthOf = (date: string) => date.slice(0, 7)
export const shiftMonth = (month: string, n: number) => addMonthsISO(`${month}-01`, n).slice(0, 7)

/** "All day", "19:30", "19:30–22:00"; for a day inside a multi-day event, "Until 16 Jan" or "Day 2 of 3". */
export function timeLabel(o: Occurrence, day?: string): string {
  const { startTime, endTime } = o.event
  const multi = o.start !== o.end
  if (multi && day && day !== o.start) {
    const n = daysBetween(o.start, day) + 1
    const total = daysBetween(o.start, o.end) + 1
    if (day === o.end && endTime) return `Until ${endTime}`
    return `Day ${n} of ${total}`
  }
  if (!startTime) return multi ? `All day · until ${formatDate(o.end, { day: 'numeric', month: 'short' })}` : 'All day'
  if (multi) return `${startTime} · until ${formatDate(o.end, { day: 'numeric', month: 'short' })}${endTime ? ` ${endTime}` : ''}`
  return endTime ? `${startTime}–${endTime}` : startTime
}

/** "Sat 14 Jan" or "Sat 14 Jan – Mon 16 Jan" (with the year when it isn't this year's). */
export function dateRangeLabel(start: string, end: string, today: string): string {
  const opts: Intl.DateTimeFormatOptions = { weekday: 'short', day: 'numeric', month: 'short' }
  const f = (d: string) => formatDate(d, d.slice(0, 4) === today.slice(0, 4) ? opts : { ...opts, year: 'numeric' })
  return start === end ? f(start) : `${f(start)} – ${f(end)}`
}

/** "Today", "Tomorrow", "Yesterday", or "Saturday 14 January". */
export function dayHeading(day: string, today: string): string {
  const n = daysBetween(today, day)
  if (n === 0) return 'Today'
  if (n === 1) return 'Tomorrow'
  if (n === -1) return 'Yesterday'
  return formatDate(day, day.slice(0, 4) === today.slice(0, 4) ? { weekday: 'long', day: 'numeric', month: 'long' } : { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })
}

const REPEAT_WORDS: Record<EventRepeat, [string, string]> = { week: ['week', 'weeks'], month: ['month', 'months'], year: ['year', 'years'] }

/** "Every week", "Every 2 weeks until 1 Jun 2027"; empty when it doesn't repeat. */
export function eventRepeatLabel(e: Pick<CalendarEvent, 'repeatUnit' | 'repeatEvery' | 'repeatUntil'>): string {
  if (!e.repeatUnit) return ''
  const [one, many] = REPEAT_WORDS[e.repeatUnit]
  const base = e.repeatEvery === 1 ? `Every ${one}` : `Every ${e.repeatEvery} ${many}`
  return e.repeatUntil ? `${base} until ${formatDate(e.repeatUntil)}` : base
}

export const eventRepeatWord = (unit: EventRepeat, every: number) => REPEAT_WORDS[unit][every === 1 ? 0 : 1]

/** The next occurrence that hasn't ended before `today`, or null when there's none (e.g. a repeat that has stopped). */
export function nextOccurrence(event: CalendarEvent, today: string): Occurrence | null {
  const ahead = occurrencesBetween(event, today, addDaysISO(today, 366 * event.repeatEvery + 31))
  return ahead[0] ?? null
}

/** "1 hour before", "The morning before"… or null when there's no reminder. Mirrors queue_event_reminders. */
export function reminderLabel(e: Pick<CalendarEvent, 'reminderMinutes' | 'startTime'>): string | null {
  const m = e.reminderMinutes
  if (m === null || m === undefined) return null
  if (!e.startTime) return m === 1440 ? 'The morning before' : 'The morning of'
  return m === 0 ? 'When it starts' : m === 15 ? '15 minutes before' : m === 60 ? '1 hour before' : '1 day before'
}
