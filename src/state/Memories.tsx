import { createContext, useContext, type ReactNode } from 'react'
import { backend } from '../data/backend'
import type { Memory, MemoryData, MemoryInput } from '../lib/types'
import { useSession } from './Session'
import { useHouseholdData } from './householdData'

interface MemoriesState {
  data: MemoryData
  loaded: boolean
  online: boolean
  loadError: string | null
  refresh(): Promise<void>

  memory(id: string): Memory | undefined
  /** Uploads the new photos, saves, then removes photos that were dropped. Returns the memory's id. */
  save(existing: Memory | null, input: Omit<MemoryInput, 'photos'>, keep: string[], fresh: Blob[]): Promise<string | null>
  remove(memory: Memory): Promise<boolean>
}

const EMPTY: MemoryData = { memories: [] }
const Ctx = createContext<MemoriesState | null>(null)
const BUCKET = 'memory-photos'

/** Memories data. Mounted by the Together routes (MemoriesScope) and by Home's On this day card. */
export function MemoriesProvider({ children }: { children: ReactNode }) {
  const { membership } = useSession()
  const hid = membership?.household.id ?? null
  const { data, loaded, online, loadError, refresh, write } = useHouseholdData<MemoryData>({
    hid,
    cachePrefix: 'our-space-memories-',
    empty: EMPTY,
    load: backend.loadMemories,
    subscribe: backend.subscribeMemories,
  })

  const value: MemoriesState = {
    data,
    loaded,
    online,
    loadError,
    refresh,
    memory: (id) => data.memories.find((m) => m.id === id),
    save: async (existing, input, keep, fresh) => {
      const r = await write(async () => {
        const uploaded: string[] = []
        let id: string
        try {
          for (const blob of fresh) uploaded.push(await backend.uploadPhoto(BUCKET, hid!, blob))
          const full: MemoryInput = { ...input, photos: [...keep, ...uploaded] }
          if (existing) {
            await backend.updateMemory(existing.id, full)
            id = existing.id
          } else {
            id = await backend.addMemory(hid!, full)
          }
        } catch (e) {
          await backend.deletePhotos(BUCKET, uploaded).catch(() => undefined) // don't leave orphans behind
          throw e
        }
        const dropped = (existing?.photos ?? []).filter((p) => !keep.includes(p))
        await backend.deletePhotos(BUCKET, dropped).catch(() => undefined)
        return id
      }, existing ? 'Memory saved' : `Added “${input.title}”`)
      return r.ok ? r.value : null
    },
    remove: async (memory) => {
      const r = await write(async () => {
        await backend.deleteMemory(memory.id)
        await backend.deletePhotos(BUCKET, memory.photos).catch(() => undefined)
      }, `Removed “${memory.title}”`)
      return r.ok
    },
  }

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}

export function useMemories(): MemoriesState {
  const c = useContext(Ctx)
  if (!c) throw new Error('MemoriesProvider missing')
  return c
}
