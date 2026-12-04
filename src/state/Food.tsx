import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { backend } from '../data/backend'
import type { FoodData, FoodPlace, FoodPlaceInput, FoodRating, FoodVisit, Tier } from '../lib/types'
import { compareWatchedDesc, errorMessage } from '../lib/format'
import { useSession } from './Session'
import { useOnline } from './useOnline'
import { useToast } from './Toasts'

/** Food places state: the same offline cache / live sync / refused-offline writes as the movie collection. */
interface FoodState {
  data: FoodData
  loaded: boolean
  online: boolean
  loadError: string | null
  refresh(): Promise<void>

  place(id: string): FoodPlace | undefined
  placeByGoogleId(googleId: string): FoodPlace | undefined
  visits(placeId: string): FoodVisit[]
  ratings(placeId: string): FoodRating[]

  /** Returns the new (or existing) place id, or null when it failed. */
  addPlace(input: FoodPlaceInput): Promise<string | null>
  updatePlace(id: string, input: FoodPlaceInput): Promise<boolean>
  deletePlace(place: FoodPlace): Promise<boolean>
  logVisit(placeId: string, visitedOn: string | null): Promise<boolean>
  updateVisit(visitId: string, visitedOn: string | null): Promise<boolean>
  deleteVisit(visitId: string): Promise<boolean>
  /**
   * Saves my rating. `newPhotos` are uploaded first; `keepPhotos` are already-stored paths to keep.
   * Stored photos that are no longer kept are deleted afterwards.
   */
  saveRating(placeId: string, tier: Tier, review: string | null, keepPhotos: string[], newPhotos: Blob[]): Promise<boolean>
  deleteRating(placeId: string): Promise<boolean>
}

const EMPTY: FoodData = { places: [], visits: [], ratings: [] }
const Ctx = createContext<FoodState | null>(null)
const cacheKey = (hid: string) => `our-space-food-${hid}`

export function FoodProvider({ children }: { children: ReactNode }) {
  const { membership, user } = useSession()
  const hid = membership?.household.id ?? null
  const online = useOnline()
  const toast = useToast()
  const [data, setData] = useState<FoodData>(EMPTY)
  const [loaded, setLoaded] = useState(false)
  const [loadError, setLoadError] = useState<string | null>(null)
  const inflight = useRef(0)

  useEffect(() => {
    if (!hid) return
    try {
      const raw = localStorage.getItem(cacheKey(hid))
      if (raw) {
        setData(JSON.parse(raw) as FoodData)
        setLoaded(true)
      }
    } catch {
      /* ignore broken cache */
    }
  }, [hid])

  const refresh = useCallback(async () => {
    if (!hid) return
    const ticket = ++inflight.current
    try {
      const fresh = await backend.loadFood(hid)
      if (ticket !== inflight.current) return
      setData(fresh)
      setLoaded(true)
      setLoadError(null)
      try {
        localStorage.setItem(cacheKey(hid), JSON.stringify(fresh))
      } catch {
        /* cache is a convenience */
      }
    } catch (e) {
      if (ticket !== inflight.current) return
      setLoadError(errorMessage(e))
    }
  }, [hid])

  useEffect(() => {
    if (online) void refresh()
  }, [online, refresh])

  useEffect(() => {
    const onVisible = () => {
      if (document.visibilityState === 'visible' && navigator.onLine) void refresh()
    }
    document.addEventListener('visibilitychange', onVisible)
    return () => document.removeEventListener('visibilitychange', onVisible)
  }, [refresh])

  useEffect(() => {
    if (!hid) return
    let t: ReturnType<typeof setTimeout> | undefined
    const off = backend.subscribeFood(hid, () => {
      clearTimeout(t)
      t = setTimeout(() => void refresh(), 250)
    })
    return () => {
      clearTimeout(t)
      off()
    }
  }, [hid, refresh])

  const index = useMemo(() => {
    const byId = new Map(data.places.map((p) => [p.id, p]))
    const byGoogle = new Map(data.places.filter((p) => p.googlePlaceId).map((p) => [p.googlePlaceId!, p]))
    const visits = new Map<string, FoodVisit[]>()
    for (const v of data.visits) visits.set(v.placeId, [...(visits.get(v.placeId) ?? []), v])
    for (const list of visits.values()) list.sort((a, b) => compareWatchedDesc(a.visitedOn, b.visitedOn) || b.createdAt.localeCompare(a.createdAt))
    const ratings = new Map<string, FoodRating[]>()
    for (const r of data.ratings) ratings.set(r.placeId, [...(ratings.get(r.placeId) ?? []), r])
    return { byId, byGoogle, visits, ratings }
  }, [data])

  const write = useCallback(
    async <T,>(fn: () => Promise<T>, success?: string): Promise<{ ok: true; value: T } | { ok: false }> => {
      if (!navigator.onLine) {
        toast.error('You’re offline. Changes need a connection — try again once you’re back online.')
        return { ok: false }
      }
      if (!hid) return { ok: false }
      try {
        const value = await fn()
        await refresh()
        if (success) toast.ok(success)
        return { ok: true, value }
      } catch (e) {
        toast.error(errorMessage(e))
        void refresh()
        return { ok: false }
      }
    },
    [hid, refresh, toast],
  )
  const ok = (r: { ok: boolean }) => r.ok

  const value: FoodState = {
    data,
    loaded,
    online,
    loadError,
    refresh,
    place: (id) => index.byId.get(id),
    placeByGoogleId: (g) => index.byGoogle.get(g),
    visits: (id) => index.visits.get(id) ?? [],
    ratings: (id) => index.ratings.get(id) ?? [],

    addPlace: async (input) => {
      const r = await write(() => backend.addPlace(hid!, input), `Added “${input.name}”`)
      return r.ok ? r.value : null
    },
    updatePlace: async (id, input) => ok(await write(() => backend.updatePlace(id, input), 'Place updated')),
    deletePlace: async (place) =>
      ok(
        await write(async () => {
          // Remove both people's review photos along with the place.
          const photos = (index.ratings.get(place.id) ?? []).flatMap((r) => r.photos)
          await backend.deletePlace(place.id)
          await backend.deleteFoodPhotos(photos).catch(() => undefined)
        }, `Removed “${place.name}”`),
      ),
    logVisit: async (id, d) => ok(await write(() => backend.logVisit(hid!, id, d), 'Visit saved')),
    updateVisit: async (id, d) => ok(await write(() => backend.updateVisit(id, d), 'Visit date updated')),
    deleteVisit: async (id) => ok(await write(() => backend.deleteVisit(id), 'Visit removed')),
    saveRating: async (placeId, tier, review, keep, fresh) =>
      ok(
        await write(async () => {
          const before = (index.ratings.get(placeId) ?? []).find((r) => r.userId === user?.id)?.photos ?? []
          const uploaded: string[] = []
          try {
            for (const blob of fresh) uploaded.push(await backend.uploadFoodPhoto(hid!, blob))
            await backend.saveFoodRating(hid!, placeId, tier, review, [...keep, ...uploaded])
          } catch (e) {
            await backend.deleteFoodPhotos(uploaded).catch(() => undefined) // don't leave orphans behind
            throw e
          }
          const dropped = before.filter((p) => !keep.includes(p))
          await backend.deleteFoodPhotos(dropped).catch(() => undefined)
        }, 'Rating saved'),
      ),
    deleteRating: async (placeId) =>
      ok(
        await write(async () => {
          const photos = (index.ratings.get(placeId) ?? []).find((r) => r.userId === user?.id)?.photos ?? []
          await backend.deleteFoodRating(placeId)
          await backend.deleteFoodPhotos(photos).catch(() => undefined)
        }, 'Rating cleared'),
      ),
  }

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}

export function useFood(): FoodState {
  const c = useContext(Ctx)
  if (!c) throw new Error('FoodProvider missing')
  return c
}
