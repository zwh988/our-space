import { daysBetween } from './days'
import type { Memory, MemoryLinkKind } from './types'

export const MAX_MEMORY_PHOTOS = 10

/** Newest first by the day it happened; memories without a date come last (newest added first). */
export function compareMemories(a: Memory, b: Memory): number {
  if (a.happenedOn && b.happenedOn && a.happenedOn !== b.happenedOn) return a.happenedOn < b.happenedOn ? 1 : -1
  if (!!a.happenedOn !== !!b.happenedOn) return a.happenedOn ? -1 : 1
  return a.createdAt < b.createdAt ? 1 : a.createdAt > b.createdAt ? -1 : 0
}

export interface MemoryGroup {
  key: string
  label: string
  items: Memory[]
}

/** Timeline groups: one per year (newest first), then "Date not recorded". */
export function groupByYear(memories: Memory[]): MemoryGroup[] {
  const groups = new Map<string, Memory[]>()
  for (const m of [...memories].sort(compareMemories)) {
    const key = m.happenedOn ? m.happenedOn.slice(0, 4) : 'undated'
    groups.set(key, [...(groups.get(key) ?? []), m])
  }
  return [...groups].map(([key, items]) => ({ key, label: key === 'undated' ? 'Date not recorded' : key, items }))
}

const isLeap = (year: number) => (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0

/**
 * Whole years since `day` if today is its anniversary (29 February counts on the 28th in other years),
 * else null. Mirrors public.same_day_of_year in the memories migration.
 */
export function anniversaryYears(day: string, today: string): number | null {
  const years = Number(today.slice(0, 4)) - Number(day.slice(0, 4))
  if (years < 1) return null
  const md = day.slice(5)
  const todayMd = today.slice(5)
  if (md === todayMd) return years
  if (md === '02-29' && todayMd === '02-28' && !isLeap(Number(today.slice(0, 4)))) return years
  return null
}

/** Dated memories from earlier years on today's date: milestones first, then the oldest first. */
export function onThisDay(memories: Memory[], today: string): { memory: Memory; years: number }[] {
  return memories
    .flatMap((memory) => {
      const years = memory.happenedOn ? anniversaryYears(memory.happenedOn, today) : null
      return years ? [{ memory, years }] : []
    })
    .sort((a, b) => Number(b.memory.milestone) - Number(a.memory.milestone) || b.years - a.years)
}

export const yearsAgoLabel = (years: number) => (years === 1 ? 'A year ago today' : `${years} years ago today`)

/** "Today", "3 days ago", "5 months ago", "2 years ago" (how long since a milestone). */
export function sinceLabel(day: string, today: string): string {
  const days = daysBetween(day, today)
  if (days < 0) return 'Coming up'
  if (days === 0) return 'Today'
  if (days < 31) return days === 1 ? 'Yesterday' : `${days} days ago`
  const months = (Number(today.slice(0, 4)) - Number(day.slice(0, 4))) * 12 + Number(today.slice(5, 7)) - Number(day.slice(5, 7)) - (today.slice(8) < day.slice(8) ? 1 : 0)
  if (months < 12) return months <= 1 ? 'A month ago' : `${months} months ago`
  const years = Math.floor(months / 12)
  return years === 1 ? 'A year ago' : `${years} years ago`
}

export const LINK_LABELS: Record<MemoryLinkKind, string> = {
  movie: 'Movie or series',
  food: 'Food place',
  date: 'Date idea',
  event: 'Calendar event',
}
