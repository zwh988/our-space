import { createContext, useContext, useMemo, type ReactNode } from 'react'
import { backend } from '../data/backend'
import type { FoodData, FoodPlace, FoodPlaceInput, FoodRating, FoodVisit, Tier } from '../lib/types'
import { compareWatchedDesc } from '../lib/format'
import { useSession } from './Session'
import { savePhotoRating, useHouseholdData } from './householdData'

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
const BUCKET = 'food-photos' as const

export function FoodProvider({ children }: { children: ReactNode }) {
  const { membership, user } = useSession()
  const hid = membership?.household.id ?? null
  const { data, loaded, online, loadError, refresh, write } = useHouseholdData<FoodData>({
    hid,
    cachePrefix: 'our-space-food-',
    empty: EMPTY,
    load: backend.loadFood,
    subscribe: backend.subscribeFood,
  })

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
          await backend.deletePhotos(BUCKET, photos).catch(() => undefined)
        }, `Removed “${place.name}”`),
      ),
    logVisit: async (id, d) => ok(await write(() => backend.logVisit(hid!, id, d), 'Visit saved')),
    updateVisit: async (id, d) => ok(await write(() => backend.updateVisit(id, d), 'Visit date updated')),
    deleteVisit: async (id) => ok(await write(() => backend.deleteVisit(id), 'Visit removed')),
    saveRating: async (placeId, tier, review, keep, fresh) =>
      ok(
        await write(
          () =>
            savePhotoRating({
              bucket: BUCKET,
              hid: hid!,
              before: (index.ratings.get(placeId) ?? []).find((r) => r.userId === user?.id)?.photos ?? [],
              keep,
              fresh,
              save: (photos) => backend.saveFoodRating(hid!, placeId, tier, review, photos),
            }),
          'Rating saved',
        ),
      ),
    deleteRating: async (placeId) =>
      ok(
        await write(async () => {
          const photos = (index.ratings.get(placeId) ?? []).find((r) => r.userId === user?.id)?.photos ?? []
          await backend.deleteFoodRating(placeId)
          await backend.deletePhotos(BUCKET, photos).catch(() => undefined)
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
