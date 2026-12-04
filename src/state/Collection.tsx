import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { backend, type LiveStatus } from '../data/backend'
import type { Collection, MediaKind, Movie, MovieMeta, Rating, Tier, WatchedRecord, WatchlistEntry } from '../lib/types'
import { compareWatchedDesc, errorMessage } from '../lib/format'
import { titleKey, withKind } from '../lib/media'
import { useSession } from './Session'
import { useOnline } from './useOnline'
import { useToast } from './Toasts'

export type SyncState = 'loading' | 'syncing' | 'synced' | 'offline' | 'error'

interface CollectionState {
  data: Collection
  loaded: boolean
  sync: SyncState
  live: LiveStatus
  online: boolean
  lastSynced: string | null
  loadError: string | null
  refresh(): Promise<void>

  movie(id: string): Movie | undefined
  movieByTmdb(tmdbId: number, kind: MediaKind): Movie | undefined
  watchlistEntry(movieId: string): WatchlistEntry | undefined
  watchedRecords(movieId: string): WatchedRecord[]
  ratings(movieId: string): Rating[]

  addToWatchlist(meta: MovieMeta): Promise<boolean>
  removeFromWatchlist(entryId: string): Promise<boolean>
  markWatched(meta: MovieMeta, watchedOn: string | null): Promise<boolean>
  updateWatched(recordId: string, watchedOn: string | null): Promise<boolean>
  deleteWatched(recordId: string): Promise<boolean>
  saveRating(meta: MovieMeta, tier: Tier, review: string | null): Promise<boolean>
  deleteRating(movieId: string): Promise<boolean>
}

const EMPTY: Collection = { movies: [], watchlist: [], watched: [], ratings: [] }
const Ctx = createContext<CollectionState | null>(null)
const cacheKey = (hid: string) => `our-space-collection-${hid}`

/** The last saved copy, shown at once (works offline / when the server is slow). */
function readCache(hid: string | null): { data: Collection; at: string } | null {
  if (!hid) return null
  try {
    const raw = localStorage.getItem(cacheKey(hid))
    if (!raw) return null
    const c = JSON.parse(raw) as { data: Collection; at: string }
    return { data: { ...c.data, movies: c.data.movies.map(withKind) }, at: c.at }
  } catch {
    return null // ignore a broken cache
  }
}

export function CollectionProvider({ children }: { children: ReactNode }) {
  const { membership } = useSession()
  const hid = membership?.household.id ?? null
  const online = useOnline()
  const toast = useToast()

  // App.tsx keys this provider by household, so the cache is read once per household.
  const [cached] = useState(() => readCache(hid))
  const [data, setData] = useState<Collection>(cached?.data ?? EMPTY)
  const [loaded, setLoaded] = useState(!!cached)
  const [sync, setSync] = useState<SyncState>('loading')
  const [live, setLive] = useState<LiveStatus>('connecting')
  const [lastSynced, setLastSynced] = useState<string | null>(cached?.at ?? null)
  const [loadError, setLoadError] = useState<string | null>(null)
  const inflight = useRef(0)

  const refresh = useCallback(async () => {
    if (!hid) return
    const ticket = ++inflight.current
    setSync((s) => (s === 'loading' ? s : 'syncing'))
    try {
      const fresh = await backend.loadCollection(hid)
      if (ticket !== inflight.current) return // a newer refresh superseded this one
      const at = new Date().toISOString()
      setData(fresh)
      setLastSynced(at)
      setLoaded(true)
      setLoadError(null)
      setSync('synced')
      localStorage.setItem(cacheKey(hid), JSON.stringify({ data: fresh, at }))
    } catch (e) {
      if (ticket !== inflight.current) return
      setLoadError(errorMessage(e))
      setSync(navigator.onLine ? 'error' : 'offline')
    }
  }, [hid])

  // Load at start and catch up when coming back online.
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- starts a load; the "syncing" status it sets first is the point
    if (online) void refresh()
    else setSync('offline')
  }, [online, refresh])

  useEffect(() => {
    const onVisible = () => {
      if (document.visibilityState === 'visible' && navigator.onLine) void refresh()
    }
    document.addEventListener('visibilitychange', onVisible)
    return () => document.removeEventListener('visibilitychange', onVisible)
  }, [refresh])

  // Live updates from the partner's devices (debounced into a single refresh).
  useEffect(() => {
    if (!hid) return
    let t: ReturnType<typeof setTimeout> | undefined
    const off = backend.subscribe(
      hid,
      () => {
        clearTimeout(t)
        t = setTimeout(() => void refresh(), 250)
      },
      setLive,
    )
    return () => {
      clearTimeout(t)
      off()
    }
  }, [hid, refresh])

  const index = useMemo(() => {
    const byId = new Map(data.movies.map((m) => [m.id, m]))
    const byTmdb = new Map(data.movies.filter((m) => m.tmdbId != null).map((m) => [titleKey(m.kind, m.tmdbId), m]))
    const wl = new Map(data.watchlist.map((w) => [w.movieId, w]))
    const watched = new Map<string, WatchedRecord[]>()
    for (const w of data.watched) watched.set(w.movieId, [...(watched.get(w.movieId) ?? []), w])
    for (const list of watched.values()) list.sort((a, b) => compareWatchedDesc(a.watchedOn, b.watchedOn) || b.createdAt.localeCompare(a.createdAt))
    const ratings = new Map<string, Rating[]>()
    for (const r of data.ratings) ratings.set(r.movieId, [...(ratings.get(r.movieId) ?? []), r])
    return { byId, byTmdb, wl, watched, ratings }
  }, [data])

  /** Runs a write; refuses offline, reports errors, refreshes afterwards. */
  const write = useCallback(
    async (fn: () => Promise<void>, success?: string): Promise<boolean> => {
      if (!navigator.onLine) {
        toast.error('You’re offline. Changes need a connection — try again once you’re back online.')
        return false
      }
      if (!hid) return false
      try {
        setSync('syncing')
        await fn()
        await refresh()
        if (success) toast.ok(success)
        return true
      } catch (e) {
        toast.error(errorMessage(e))
        setSync('error')
        void refresh()
        return false
      }
    },
    [hid, refresh, toast],
  )

  const value: CollectionState = {
    data,
    loaded,
    sync,
    live,
    online,
    lastSynced,
    loadError,
    refresh,
    movie: (id) => index.byId.get(id),
    movieByTmdb: (tmdbId, kind) => index.byTmdb.get(titleKey(kind, tmdbId)),
    watchlistEntry: (movieId) => index.wl.get(movieId),
    watchedRecords: (movieId) => index.watched.get(movieId) ?? [],
    ratings: (movieId) => index.ratings.get(movieId) ?? [],

    addToWatchlist: (meta) => write(() => backend.addToWatchlist(hid!, meta), `Added “${meta.title}” to the watchlist`),
    removeFromWatchlist: (id) => write(() => backend.removeFromWatchlist(id), 'Removed from the watchlist'),
    markWatched: (meta, d) => write(() => backend.markWatched(hid!, meta, d), `Marked “${meta.title}” as ${meta.kind === 'tv' ? 'finished' : 'watched'}`),
    updateWatched: (id, d) => write(() => backend.updateWatched(id, d), 'Watch date updated'),
    deleteWatched: (id) => write(() => backend.deleteWatched(id), 'Viewing removed'),
    saveRating: (meta, tier, review) => write(() => backend.saveRating(hid!, meta, tier, review), 'Rating saved'),
    deleteRating: (movieId) => write(() => backend.deleteRating(movieId), 'Rating cleared'),
  }

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}

export function useCollection(): CollectionState {
  const c = useContext(Ctx)
  if (!c) throw new Error('CollectionProvider missing')
  return c
}
