import type { MediaKind, MovieMeta } from './types'

/** Words that change between movies and series. Everything else is shared. */
export const KIND = {
  movie: {
    path: 'movies',
    name: 'Movies',
    one: 'movie',
    many: 'movies',
    watched: 'Watched',
    watchedVerb: 'watched',
    markWatched: 'Mark watched',
    already: 'Already watched',
    logPast: 'Log a past watch',
    whenQ: 'When did you watch it?',
    searchPlaceholder: 'Search movies…',
  },
  tv: {
    path: 'series',
    name: 'Series',
    one: 'series',
    many: 'series',
    watched: 'Finished',
    watchedVerb: 'finished',
    markWatched: 'Mark finished',
    already: 'Already finished',
    logPast: 'Log a finished series',
    whenQ: 'When did you finish it?',
    searchPlaceholder: 'Search series…',
  },
} as const satisfies Record<MediaKind, Record<string, string>>

export const kindFromPath = (p: string | undefined): MediaKind => (p === 'series' ? 'tv' : 'movie')

/** Rows cached or saved before series existed have no kind: they are movies. */
export function withKind<T extends Omit<MovieMeta, 'kind'> & { kind?: MediaKind }>(m: T): T & { kind: MediaKind } {
  return { ...m, kind: m.kind === 'tv' ? 'tv' : 'movie' }
}

export const titleKey = (kind: MediaKind, tmdbId: number) => `${kind}:${tmdbId}`

/** "2019–2023", "2021–present" or "2019" for a series; the release year for a movie. */
export function yearsLabel(m: MovieMeta): string | null {
  if (!m.releaseYear) return null
  if (m.kind !== 'tv') return String(m.releaseYear)
  const ended = m.showStatus === 'Ended' || m.showStatus === 'Canceled'
  if (!ended) return `${m.releaseYear}–present`
  if (!m.lastAirYear || m.lastAirYear === m.releaseYear) return String(m.releaseYear)
  return `${m.releaseYear}–${m.lastAirYear}`
}

/** "3 seasons · 24 episodes" */
export function seasonsLabel(m: MovieMeta): string | null {
  if (m.kind !== 'tv' || !m.seasonCount) return null
  const s = `${m.seasonCount} season${m.seasonCount === 1 ? '' : 's'}`
  return m.episodeCount ? `${s} · ${m.episodeCount} episodes` : s
}

/** Plain-language TMDB status for a series. */
export function statusLabel(m: MovieMeta): string | null {
  switch (m.showStatus) {
    case 'Ended':
      return 'Ended'
    case 'Canceled':
      return 'Cancelled'
    case 'Returning Series':
      return 'Still running'
    case 'In Production':
    case 'Planned':
      return 'Coming soon'
    default:
      return m.showStatus ?? null
  }
}
