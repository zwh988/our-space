import { createContext, useContext, useMemo, type ReactNode } from 'react'
import { backend } from '../data/backend'
import type { CalendarData, CalendarEvent, CalendarEventInput } from '../lib/types'
import { useSession } from './Session'
import { useHouseholdData } from './householdData'

/** Calendar state: the household's events. Repeats are expanded where they're shown (lib/calendar.ts). */
interface CalendarState {
  data: CalendarData
  loaded: boolean
  online: boolean
  loadError: string | null
  refresh(): Promise<void>

  event(id: string): CalendarEvent | undefined
  /** Events that plan this date idea. */
  eventsForIdea(ideaId: string): CalendarEvent[]

  /** Returns the new event id, or null when it failed. */
  addEvent(input: CalendarEventInput): Promise<string | null>
  updateEvent(id: string, input: CalendarEventInput): Promise<boolean>
  deleteEvent(event: CalendarEvent): Promise<boolean>
}

const EMPTY: CalendarData = { events: [] }
const Ctx = createContext<CalendarState | null>(null)

export function CalendarProvider({ children }: { children: ReactNode }) {
  const { membership } = useSession()
  const hid = membership?.household.id ?? null
  const { data, loaded, online, loadError, refresh, write } = useHouseholdData<CalendarData>({
    hid,
    cachePrefix: 'our-space-calendar-',
    empty: EMPTY,
    load: backend.loadCalendar,
    subscribe: backend.subscribeCalendar,
  })

  const index = useMemo(() => {
    const byId = new Map(data.events.map((e) => [e.id, e]))
    const byIdea = new Map<string, CalendarEvent[]>()
    for (const e of data.events) if (e.dateIdeaId) byIdea.set(e.dateIdeaId, [...(byIdea.get(e.dateIdeaId) ?? []), e])
    return { byId, byIdea }
  }, [data])

  const value: CalendarState = {
    data,
    loaded,
    online,
    loadError,
    refresh,
    event: (id) => index.byId.get(id),
    eventsForIdea: (id) => index.byIdea.get(id) ?? [],
    addEvent: async (input) => {
      const r = await write(() => backend.addEvent(hid!, input), `Added “${input.title}”`)
      return r.ok ? r.value : null
    },
    updateEvent: async (id, input) => (await write(() => backend.updateEvent(id, input), 'Event updated')).ok,
    deleteEvent: async (event) => (await write(() => backend.deleteEvent(event.id), `Removed “${event.title}”`)).ok,
  }

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}

export function useCalendar(): CalendarState {
  const c = useContext(Ctx)
  if (!c) throw new Error('CalendarProvider missing')
  return c
}
