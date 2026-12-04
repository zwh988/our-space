import { formatDate } from './format'
import type { RepeatUnit, Task } from './types'

import { addDaysISO, addMonthsISO, daysBetween } from './days'

// The plain-date helpers live in days.ts (shared with the calendar); re-exported for existing imports.
export { addDaysISO, addMonthsISO, daysBetween, localDayOf } from './days'

/**
 * The next due date after a tick: the first repeat date after both `due` and `today`, so missed dates
 * are skipped. Days and weeks step from `due`; months and years step from `anchor` (or `due`) so the
 * day of the month survives short months. Mirrors `public.task_next_due` in the tasks migration;
 * both are tested against `nextDueCases.json`.
 */
export function nextDue(due: string, anchor: string | null, unit: RepeatUnit, every: number, today: string): string {
  if (unit === 'day' || unit === 'week') {
    const step = every * (unit === 'day' ? 1 : 7)
    return addDaysISO(due, step * Math.max(1, Math.floor(daysBetween(due, today) / step) + 1))
  }
  const step = every * (unit === 'month' ? 1 : 12)
  const base = anchor ?? due
  for (let k = 1; k < 100000; k++) {
    const next = addMonthsISO(base, k * step)
    if (next > due && next > today) return next
  }
  return due
}

export type DueGroup = 'overdue' | 'today' | 'soon' | 'later' | 'none'

export const DUE_GROUPS: { key: DueGroup; label: string }[] = [
  { key: 'overdue', label: 'Overdue' },
  { key: 'today', label: 'Today' },
  { key: 'soon', label: 'Next 7 days' },
  { key: 'later', label: 'Later' },
  { key: 'none', label: 'No due date' },
]

export function dueGroup(due: string | null, today: string): DueGroup {
  if (!due) return 'none'
  const days = daysBetween(today, due)
  if (days < 0) return 'overdue'
  if (days === 0) return 'today'
  if (days <= 7) return 'soon'
  return 'later'
}

/** "Due today", "Due tomorrow", "Due Friday", "Due 12 Dec", "Overdue · 2 Dec". */
export function dueLabel(due: string | null, today: string): string {
  if (!due) return 'No due date'
  const days = daysBetween(today, due)
  const sameYear = due.slice(0, 4) === today.slice(0, 4)
  const short = formatDate(due, sameYear ? { day: 'numeric', month: 'short' } : { day: 'numeric', month: 'short', year: 'numeric' })
  if (days < 0) return days === -1 ? 'Overdue · yesterday' : `Overdue · ${short}`
  if (days === 0) return 'Due today'
  if (days === 1) return 'Due tomorrow'
  if (days < 7) return `Due ${formatDate(due, { weekday: 'long' })}`
  return `Due ${short}`
}

const UNIT_WORDS: Record<RepeatUnit, [string, string]> = {
  day: ['day', 'days'],
  week: ['week', 'weeks'],
  month: ['month', 'months'],
  year: ['year', 'years'],
}

export const REPEAT_UNITS: RepeatUnit[] = ['day', 'week', 'month', 'year']

/** "Every week", "Every 2 weeks"; empty when it doesn't repeat. */
export function repeatLabel(unit: RepeatUnit | null, every: number): string {
  if (!unit) return ''
  const [one, many] = UNIT_WORDS[unit]
  return every === 1 ? `Every ${one}` : `Every ${every} ${many}`
}

export const unitWord = (unit: RepeatUnit, every: number) => UNIT_WORDS[unit][every === 1 ? 0 : 1]

/** Soonest due first, tasks without a date last; then oldest first. */
export function compareByDue(a: Pick<Task, 'dueOn' | 'createdAt'>, b: Pick<Task, 'dueOn' | 'createdAt'>): number {
  if (a.dueOn !== b.dueOn) {
    if (a.dueOn === null) return 1
    if (b.dueOn === null) return -1
    return a.dueOn.localeCompare(b.dueOn)
  }
  return a.createdAt.localeCompare(b.createdAt)
}

/** Who-it's-for filter: 'mine' includes either-of-us tasks. */
export type ForFilter = '' | 'mine' | 'partner' | 'either'

export function matchesFor(task: Pick<Task, 'forUser'>, filter: ForFilter, me: string | undefined): boolean {
  if (filter === 'mine') return task.forUser === null || task.forUser === me
  if (filter === 'partner') return task.forUser !== null && task.forUser !== me
  if (filter === 'either') return task.forUser === null
  return true
}
