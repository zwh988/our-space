import { createContext, useContext, useMemo, type ReactNode } from 'react'
import { backend } from '../data/backend'
import type { DateCompletion, DateData, DateIdea, DateIdeaInput, DateRating, Tier } from '../lib/types'
import { compareWatchedDesc } from '../lib/format'
import { useSession } from './Session'
import { savePhotoRating, useHouseholdData } from './householdData'

/** Date ideas state: the idea jar, the times we did each one, and our ratings. */
interface DatesState {
  data: DateData
  loaded: boolean
  online: boolean
  loadError: string | null
  refresh(): Promise<void>

  idea(id: string): DateIdea | undefined
  /** Newest first (undated ones by when they were logged). */
  completions(ideaId: string): DateCompletion[]
  ratings(ideaId: string): DateRating[]
  /** Ideas linked to a food place. */
  ideasForPlace(placeId: string): DateIdea[]

  /** Returns the new idea id, or null when it failed. */
  addIdea(input: DateIdeaInput): Promise<string | null>
  updateIdea(id: string, input: DateIdeaInput): Promise<boolean>
  deleteIdea(idea: DateIdea): Promise<boolean>
  logDate(ideaId: string, doneOn: string | null): Promise<boolean>
  updateDone(completionId: string, doneOn: string | null): Promise<boolean>
  deleteDone(completionId: string): Promise<boolean>
  saveRating(ideaId: string, tier: Tier, review: string | null, keepPhotos: string[], newPhotos: Blob[]): Promise<boolean>
  deleteRating(ideaId: string): Promise<boolean>
}

const EMPTY: DateData = { ideas: [], completions: [], ratings: [] }
const BUCKET = 'date-photos' as const
const Ctx = createContext<DatesState | null>(null)

export function DatesProvider({ children }: { children: ReactNode }) {
  const { membership, user } = useSession()
  const hid = membership?.household.id ?? null
  const { data, loaded, online, loadError, refresh, write } = useHouseholdData<DateData>({
    hid,
    cachePrefix: 'our-space-dates-',
    empty: EMPTY,
    load: backend.loadDates,
    subscribe: backend.subscribeDates,
  })

  const index = useMemo(() => {
    const byId = new Map(data.ideas.map((i) => [i.id, i]))
    const done = new Map<string, DateCompletion[]>()
    for (const c of data.completions) done.set(c.ideaId, [...(done.get(c.ideaId) ?? []), c])
    for (const list of done.values()) list.sort((a, b) => compareWatchedDesc(a.doneOn, b.doneOn) || b.createdAt.localeCompare(a.createdAt))
    const ratings = new Map<string, DateRating[]>()
    for (const r of data.ratings) ratings.set(r.ideaId, [...(ratings.get(r.ideaId) ?? []), r])
    const byPlace = new Map<string, DateIdea[]>()
    for (const i of data.ideas) if (i.foodPlaceId) byPlace.set(i.foodPlaceId, [...(byPlace.get(i.foodPlaceId) ?? []), i])
    return { byId, done, ratings, byPlace }
  }, [data])

  const ok = (r: { ok: boolean }) => r.ok
  const myPhotos = (ideaId: string) => (index.ratings.get(ideaId) ?? []).find((r) => r.userId === user?.id)?.photos ?? []

  const value: DatesState = {
    data,
    loaded,
    online,
    loadError,
    refresh,
    idea: (id) => index.byId.get(id),
    completions: (id) => index.done.get(id) ?? [],
    ratings: (id) => index.ratings.get(id) ?? [],
    ideasForPlace: (id) => index.byPlace.get(id) ?? [],

    addIdea: async (input) => {
      const r = await write(() => backend.addIdea(hid!, input), `Added “${input.title}” to the jar`)
      return r.ok ? r.value : null
    },
    updateIdea: async (id, input) => ok(await write(() => backend.updateIdea(id, input), 'Idea updated')),
    deleteIdea: async (idea) =>
      ok(
        await write(async () => {
          const photos = (index.ratings.get(idea.id) ?? []).flatMap((r) => r.photos)
          await backend.deleteIdea(idea.id)
          await backend.deletePhotos(BUCKET, photos).catch(() => undefined)
        }, `Removed “${idea.title}”`),
      ),
    logDate: async (id, d) => ok(await write(() => backend.logDate(hid!, id, d), 'Date saved')),
    updateDone: async (id, d) => ok(await write(() => backend.updateDateDone(id, d), 'Date updated')),
    deleteDone: async (id) => ok(await write(() => backend.deleteDateDone(id), 'Removed')),
    saveRating: async (ideaId, tier, review, keep, fresh) =>
      ok(
        await write(
          () =>
            savePhotoRating({
              bucket: BUCKET,
              hid: hid!,
              before: myPhotos(ideaId),
              keep,
              fresh,
              save: (photos) => backend.saveDateRating(hid!, ideaId, tier, review, photos),
            }),
          'Rating saved',
        ),
      ),
    deleteRating: async (ideaId) =>
      ok(
        await write(async () => {
          const photos = myPhotos(ideaId)
          await backend.deleteDateRating(ideaId)
          await backend.deletePhotos(BUCKET, photos).catch(() => undefined)
        }, 'Rating cleared'),
      ),
  }

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}

export function useDates(): DatesState {
  const c = useContext(Ctx)
  if (!c) throw new Error('DatesProvider missing')
  return c
}
