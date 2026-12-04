import { DEMO_MODE, TMDB_DIRECT_TOKEN, TMDB_PROXY_URL } from './config'
import { backend } from '../data/backend'
import type { MovieMeta } from './types'
import { DEMO_CATALOGUE } from '../data/demoCatalogue'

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

interface RawMovie {
  id: number
  title: string
  original_title?: string
  release_date?: string
  overview?: string
  tagline?: string
  poster_path?: string | null
  backdrop_path?: string | null
  genre_ids?: number[]
  genres?: { id: number; name: string }[]
  runtime?: number | null
  original_language?: string
  vote_average?: number
}

let genreMap: Promise<Map<number, string>> | null = null

function genres(): Promise<Map<number, string>> {
  if (!genreMap) {
    genreMap = tmdbGet<{ genres: { id: number; name: string }[] }>('genre/movie/list', { language: 'en' })
      .then((r) => new Map(r.genres.map((g) => [g.id, g.name])))
      .catch((e) => {
        genreMap = null
        throw e
      })
  }
  return genreMap
}

function toMeta(m: RawMovie, gmap?: Map<number, string>): MovieMeta {
  const year = m.release_date ? Number(m.release_date.slice(0, 4)) : null
  return {
    tmdbId: m.id,
    title: m.title,
    originalTitle: m.original_title ?? null,
    releaseDate: m.release_date || null,
    releaseYear: year && !Number.isNaN(year) ? year : null,
    overview: m.overview || null,
    tagline: m.tagline || null,
    posterPath: m.poster_path ?? null,
    backdropPath: m.backdrop_path ?? null,
    genres: m.genres ? m.genres.map((g) => g.name) : (m.genre_ids ?? []).map((id) => gmap?.get(id)).filter((g): g is string => !!g),
    runtime: m.runtime ?? null,
    originalLanguage: m.original_language ?? null,
    tmdbRating: typeof m.vote_average === 'number' && m.vote_average > 0 ? Math.round(m.vote_average * 10) / 10 : null,
  }
}

export async function searchMovies(query: string, page = 1): Promise<SearchPage> {
  if (tmdbSource() === 'demo') return demoSearch(query, page)
  const [res, gmap] = await Promise.all([
    tmdbGet<{ results: RawMovie[]; page: number; total_pages: number }>('search/movie', {
      query,
      page: String(page),
      include_adult: 'false',
      language: 'en-US',
    }),
    genres().catch(() => undefined),
  ])
  return { results: res.results.map((m) => toMeta(m, gmap)), page: res.page, totalPages: res.total_pages }
}

export async function trendingMovies(): Promise<MovieMeta[]> {
  if (tmdbSource() === 'demo') return DEMO_CATALOGUE.slice(0, 12)
  const [res, gmap] = await Promise.all([
    tmdbGet<{ results: RawMovie[] }>('trending/movie/week', { language: 'en-US' }),
    genres().catch(() => undefined),
  ])
  return res.results.map((m) => toMeta(m, gmap))
}

export async function movieDetails(tmdbId: number): Promise<MovieMeta> {
  if (tmdbSource() === 'demo') {
    const m = DEMO_CATALOGUE.find((x) => x.tmdbId === tmdbId)
    if (!m) throw new Error('Movie not found')
    return m
  }
  const raw = await tmdbGet<RawMovie>(`movie/${tmdbId}`, { language: 'en-US' })
  return toMeta(raw)
}

function demoSearch(query: string, page: number): SearchPage {
  const q = query.trim().toLowerCase()
  const results = DEMO_CATALOGUE.filter(
    (m) => m.title.toLowerCase().includes(q) || m.genres.some((g) => g.toLowerCase().includes(q)) || String(m.releaseYear) === q,
  )
  return { results, page, totalPages: 1 }
}
