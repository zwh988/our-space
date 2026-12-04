import type { DateDuration, DateIdea } from './types'

export const DURATIONS: Record<DateDuration, string> = {
  short: 'An hour or two',
  evening: 'An evening',
  day: 'A whole day',
  weekend: 'A weekend',
}

/** Shortest first, for "quickest" sorting and the "up to" filter. */
export const DURATION_ORDER: DateDuration[] = ['short', 'evening', 'day', 'weekend']

export const COSTS = ['Free', '$', '$$', '$$$'] as const

export const costLabel = (level: number | null | undefined): string => (level == null ? '' : COSTS[level] ?? '')

/** Starting suggestions for the category field; anything typed is fine too. */
export const CATEGORY_SUGGESTIONS = ['Outdoors', 'At home', 'Food & drink', 'Culture', 'Adventure', 'Cosy']

export function ideaMeta(i: Pick<DateIdea, 'category' | 'costLevel' | 'duration'>): string {
  return [i.category, i.duration ? DURATIONS[i.duration] : null, costLabel(i.costLevel)].filter(Boolean).join(' · ')
}

/** Accepts "example.com/x" as well as full links; returns null for anything that isn't a web link. */
export function normaliseLink(raw: string | null): string | null {
  const v = raw?.trim()
  if (!v || /\s/.test(v)) return null // some browsers' URL parsing accepts spaces; links never have them
  const withScheme = /^https?:\/\//i.test(v) ? v : `https://${v}`
  try {
    const u = new URL(withScheme)
    const web = (u.protocol === 'http:' || u.protocol === 'https:') && u.hostname.includes('.')
    return web ? u.toString() : null
  } catch {
    return null
  }
}

export const hostOf = (url: string) => {
  try {
    return new URL(url).hostname.replace(/^www\./, '')
  } catch {
    return url
  }
}
