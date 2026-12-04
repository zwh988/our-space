export type Tier = 'S' | 'A' | 'B' | 'C' | 'D'

/** What kind of title an item is. Both kinds share the same tables and screens. */
export type MediaKind = 'movie' | 'tv'

/** Title metadata (a movie or a series) as it comes from TMDB (or the demo catalogue). */
export interface MovieMeta {
  kind: MediaKind
  tmdbId: number
  title: string
  originalTitle?: string | null
  releaseDate?: string | null
  releaseYear?: number | null
  overview?: string | null
  tagline?: string | null
  posterPath?: string | null
  backdropPath?: string | null
  genres: string[]
  runtime?: number | null
  originalLanguage?: string | null
  tmdbRating?: number | null
  /** Series only. releaseDate/releaseYear hold the first air date. */
  seasonCount?: number | null
  episodeCount?: number | null
  lastAirYear?: number | null
  showStatus?: string | null
}

/** A movie stored in the household's collection. */
export interface Movie extends MovieMeta {
  id: string
  createdAt: string
}

export interface WatchlistEntry {
  id: string
  movieId: string
  addedBy: string | null
  addedAt: string
}

export interface WatchedRecord {
  id: string
  movieId: string
  watchedOn: string | null // YYYY-MM-DD; null = watched, date not remembered
  addedBy: string | null
  createdAt: string
}

export interface Rating {
  id: string
  movieId: string
  userId: string
  tier: Tier
  review: string | null
  updatedAt: string
}

export interface Member {
  userId: string
  displayName: string
  avatar: string
}

export interface Household {
  id: string
  name: string
  inviteCode: string
}

export interface Membership {
  household: Household
  members: Member[]
}

export interface Collection {
  movies: Movie[]
  watchlist: WatchlistEntry[]
  watched: WatchedRecord[]
  ratings: Rating[]
}

export interface SessionUser {
  id: string
  email: string | null
}
