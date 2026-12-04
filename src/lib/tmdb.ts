import { DEMO_MODE, TMDB_DIRECT_TOKEN, TMDB_PROXY_URL } from './config'
import { backend } from '../data/backend'
import type { MediaKind, MovieMeta } from './types'
import { DEMO_CATALOGUE, DEMO_SERIES } from '../data/demoCatalogue'

const IMG = 'https://image.tmdb.org/t/p/'

export function posterUrl(path: string | null | undefined, size: 'w185' | 'w342' | 'w500' = 'w342'): string | null {
  return path && path.startsWith('/') ? `${IMG}${size}${path}` : null
}

export function backdropUrl(path: string | null | undefined, size: 'w780' | 'w1280' = 'w780'): string | null {
  return path && path.startsWith('/') ? `${IMG}${size}${path}` : null
}

export interface SearchPage {
  results: MovieMeta[]
  page: number
  totalPages: number
}

/** Where TMDB requests go: direct (dev token), the Supabase edge function, or the offline demo catalogue. */
export type TmdbSource = 'direct' | 'proxy' | 'demo'

// `DEMO_MODE &&` in front of each demo branch is a build-time constant, so a real build drops the demo catalogue.
export function tmdbSource(): TmdbSource {
  if (TMDB_DIRECT_TOKEN) return 'direct'
  if (DEMO_MODE) return 'demo'
  return 'proxy'
}

async function tmdbGet<T>(path: string, params: Record<string, string> = {}): Promise<T> {
  const source = tmdbSource()
  if (source === 'direct') {
    const url = new URL(`https://api.themoviedb.org/3/${path}`)
    for (const [k, v] of Object.entries(params)) url.searchParams.set(k, v)
    const res = await fetch(url, { headers: { Authorization: `Bearer ${TMDB_DIRECT_TOKEN}`, Accept: 'application/json' } })
    if (!res.ok) throw new Error(`TMDB responded with ${res.status}`)
    return res.json() as Promise<T>
  }
  if (!TMDB_PROXY_URL) throw new Error('Movie search is not configured')
  const res = await fetch(TMDB_PROXY_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...(await backend.authHeaders()) },
    body: JSON.stringify({ path, params }),
  })
  if (!res.ok) throw new Error('Movie search is unavailable right now')
  return res.json() as Promise<T>
}

interface RawTitle {
  id: number
  // movies
  title?: string
  original_title?: string
  release_date?: string
  runtime?: number | null
  // series
  name?: string
  original_name?: string
  first_air_date?: string
  last_air_date?: string
  number_of_seasons?: number
  number_of_episodes?: number
  status?: string
  // both
  overview?: string
  tagline?: string
  poster_path?: string | null
  backdrop_path?: string | null
  genre_ids?: number[]
  genres?: { id: number; name: string }[]
  original_language?: string
  vote_average?: number
}

const genreMaps: Partial<Record<MediaKind, Promise<Map<number, string>>>> = {}

function genres(kind: MediaKind): Promise<Map<number, string>> {
  let p = genreMaps[kind]
  if (!p) {
    p = tmdbGet<{ genres: { id: number; name: string }[] }>(`genre/${kind}/list`, { language: 'en' })
      .then((r) => new Map(r.genres.map((g) => [g.id, g.name])))
      .catch((e) => {
        delete genreMaps[kind]
        throw e
      })
    genreMaps[kind] = p
  }
  return p
}

const yearOf = (d?: string | null) => {
  const y = d ? Number(d.slice(0, 4)) : NaN
  return Number.isNaN(y) ? null : y
}

function toMeta(kind: MediaKind, m: RawTitle, gmap?: Map<number, string>): MovieMeta {
  const date = (kind === 'tv' ? m.first_air_date : m.release_date) || null
  const meta: MovieMeta = {
    kind,
    tmdbId: m.id,
    title: (kind === 'tv' ? m.name : m.title) ?? m.title ?? m.name ?? 'Untitled',
    originalTitle: (kind === 'tv' ? m.original_name : m.original_title) ?? null,
    releaseDate: date,
    releaseYear: yearOf(date),
    overview: m.overview || null,
    tagline: m.tagline || null,
    posterPath: m.poster_path ?? null,
    backdropPath: m.backdrop_path ?? null,
    genres: m.genres ? m.genres.map((g) => g.name) : (m.genre_ids ?? []).map((id) => gmap?.get(id)).filter((g): g is string => !!g),
    runtime: kind === 'movie' ? (m.runtime ?? null) : null,
    originalLanguage: m.original_language ?? null,
    tmdbRating: typeof m.vote_average === 'number' && m.vote_average > 0 ? Math.round(m.vote_average * 10) / 10 : null,
  }
  if (kind === 'tv') {
    meta.seasonCount = m.number_of_seasons ?? null
    meta.episodeCount = m.number_of_episodes ?? null
    meta.lastAirYear = yearOf(m.last_air_date)
    meta.showStatus = m.status ?? null
  }
  return meta
}

const demoList = (kind: MediaKind) => (kind === 'tv' ? DEMO_SERIES : DEMO_CATALOGUE)

export async function searchTitles(kind: MediaKind, query: string, page = 1): Promise<SearchPage> {
  if (DEMO_MODE && tmdbSource() === 'demo') return demoSearch(kind, query, page)
  const [res, gmap] = await Promise.all([
    tmdbGet<{ results: RawTitle[]; page: number; total_pages: number }>(`search/${kind}`, {
      query,
      page: String(page),
      include_adult: 'false',
      language: 'en-US',
    }),
    genres(kind).catch(() => undefined),
  ])
  return { results: res.results.map((m) => toMeta(kind, m, gmap)), page: res.page, totalPages: res.total_pages }
}

export async function trendingTitles(kind: MediaKind): Promise<MovieMeta[]> {
  if (DEMO_MODE && tmdbSource() === 'demo') return demoList(kind).slice(0, 12)
  const [res, gmap] = await Promise.all([
    tmdbGet<{ results: RawTitle[] }>(`trending/${kind}/week`, { language: 'en-US' }),
    genres(kind).catch(() => undefined),
  ])
  return res.results.map((m) => toMeta(kind, m, gmap))
}

export async function titleDetails(kind: MediaKind, tmdbId: number): Promise<MovieMeta> {
  if (DEMO_MODE && tmdbSource() === 'demo') {
    const m = demoList(kind).find((x) => x.tmdbId === tmdbId)
    if (!m) throw new Error('Not found')
    return m
  }
  const raw = await tmdbGet<RawTitle>(`${kind}/${tmdbId}`, { language: 'en-US' })
  return toMeta(kind, raw)
}

function demoSearch(kind: MediaKind, query: string, page: number): SearchPage {
  const q = query.trim().toLowerCase()
  const results = demoList(kind).filter(
    (m) => m.title.toLowerCase().includes(q) || m.genres.some((g) => g.toLowerCase().includes(q)) || String(m.releaseYear) === q,
  )
  return { results, page, totalPages: 1 }
}
