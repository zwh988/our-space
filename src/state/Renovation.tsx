import { createContext, useContext, useMemo, type ReactNode } from 'react'
import { backend } from '../data/backend'
import type { ItemInput, ProductInput, RenovationBatch, RenovationData, RenovationItem, RenovationProduct, RenovationRoom, RenovationWant, RoomInput } from '../lib/types'
import { compareRooms, renovationTotals, type Totals } from '../lib/renovation'
import { compressPhoto } from '../lib/photos'
import { useSession } from './Session'
import { useHouseholdData } from './householdData'

export const RENOVATION_BUCKET = 'renovation-photos' as const

/** A photo for an option: keep the stored one, replace it with a new file, or remove it. */
export type PhotoChange = { kind: 'keep' } | { kind: 'new'; file: Blob } | { kind: 'remove' }

interface RenovationState {
  data: RenovationData
  loaded: boolean
  online: boolean
  loadError: string | null
  refresh(): Promise<void>

  rooms: RenovationRoom[]
  room(id: string): RenovationRoom | undefined
  item(id: string): RenovationItem | undefined
  itemsIn(roomId: string): RenovationItem[]
  options(itemId: string): RenovationProduct[]
  product(id: string): RenovationProduct | undefined
  wants(itemId: string): RenovationWant[]
  totals: { byRoom: Map<string, Totals>; all: Totals }

  addRoom(input: RoomInput): Promise<string | null>
  updateRoom(id: string, input: RoomInput): Promise<boolean>
  deleteRoom(room: RenovationRoom): Promise<boolean>
  addItem(input: ItemInput): Promise<string | null>
  updateItem(id: string, input: ItemInput): Promise<boolean>
  deleteItem(item: RenovationItem): Promise<boolean>
  choose(item: RenovationItem, productId: string | null): Promise<boolean>
  setBought(item: RenovationItem, paidCents: number | null, boughtOn: string | null): Promise<boolean>
  addOption(itemId: string, input: ProductInput, photo: PhotoChange): Promise<boolean>
  updateOption(product: RenovationProduct, input: ProductInput, photo: PhotoChange): Promise<boolean>
  deleteOption(product: RenovationProduct): Promise<boolean>
  saveMyWants(itemId: string, mustHave: string | null, niceToHave: string | null): Promise<boolean>
  /**
   * Adds an import: fetches and stores each option's photo first (a photo that can't be fetched is skipped),
   * then adds every row. Returns how many photos were skipped, or null when the import failed.
   */
  importBatch(batch: RenovationBatch, images: Map<string, string>, onProgress?: (done: number, total: number) => void): Promise<{ photosSkipped: number } | null>
}

const EMPTY: RenovationData = { rooms: [], items: [], products: [], wants: [] }
const Ctx = createContext<RenovationState | null>(null)
const byName = <T extends { name: string }>(a: T, b: T) => a.name.localeCompare(b.name)

export function RenovationProvider({ children }: { children: ReactNode }) {
  const { membership, user } = useSession()
  const hid = membership?.household.id ?? null
  const { data, loaded, online, loadError, refresh, write } = useHouseholdData<RenovationData>({
    hid,
    cachePrefix: 'our-space-renovation-',
    empty: EMPTY,
    load: backend.loadRenovation,
    subscribe: backend.subscribeRenovation,
  })

  const index = useMemo(() => {
    const group = <T, K>(list: T[], key: (t: T) => K) => {
      const m = new Map<K, T[]>()
      for (const t of list) m.set(key(t), [...(m.get(key(t)) ?? []), t])
      return m
    }
    const itemsByRoom = group(data.items, (i) => i.roomId)
    for (const list of itemsByRoom.values()) list.sort(byName)
    const options = group(data.products, (p) => p.itemId)
    for (const list of options.values()) list.sort((a, b) => a.createdAt.localeCompare(b.createdAt) || byName(a, b))
    return {
      rooms: [...data.rooms].sort(compareRooms),
      roomById: new Map(data.rooms.map((r) => [r.id, r])),
      itemById: new Map(data.items.map((i) => [i.id, i])),
      productById: new Map(data.products.map((p) => [p.id, p])),
      itemsByRoom,
      options,
      wants: group(data.wants, (w) => w.itemId),
      totals: renovationTotals(data),
    }
  }, [data])

  const ok = (r: { ok: boolean }) => r.ok
  const dropPhotos = (paths: (string | null)[]) => backend.deletePhotos(RENOVATION_BUCKET, paths.filter((p): p is string => !!p)).catch(() => undefined)
  /** Uploads a new photo when there is one; returns the path the option should keep. */
  const storePhoto = async (change: PhotoChange, current: string | null) => {
    if (change.kind === 'keep') return current
    if (change.kind === 'remove') return null
    return backend.uploadPhoto(RENOVATION_BUCKET, hid!, await compressPhoto(change.file))
  }

  const value: RenovationState = {
    data,
    loaded,
    online,
    loadError,
    refresh,
    rooms: index.rooms,
    room: (id) => index.roomById.get(id),
    item: (id) => index.itemById.get(id),
    itemsIn: (id) => index.itemsByRoom.get(id) ?? [],
    options: (id) => index.options.get(id) ?? [],
    product: (id) => index.productById.get(id),
    wants: (id) => index.wants.get(id) ?? [],
    totals: index.totals,

    addRoom: async (input) => {
      const r = await write(() => backend.addRoom(hid!, input), `Added “${input.name}”`)
      return r.ok ? r.value : null
    },
    updateRoom: async (id, input) => ok(await write(() => backend.updateRoom(id, input), 'Room updated')),
    deleteRoom: async (room) =>
      ok(
        await write(async () => {
          const items = new Set((index.itemsByRoom.get(room.id) ?? []).map((i) => i.id))
          const photos = data.products.filter((p) => items.has(p.itemId)).map((p) => p.photo)
          await backend.deleteRoom(room.id)
          await dropPhotos(photos)
        }, `Removed “${room.name}”`),
      ),
    addItem: async (input) => {
      const r = await write(() => backend.addItem(hid!, input), `Added “${input.name}”`)
      return r.ok ? r.value : null
    },
    updateItem: async (id, input) => ok(await write(() => backend.updateItem(id, input), 'Item updated')),
    deleteItem: async (item) =>
      ok(
        await write(async () => {
          const photos = (index.options.get(item.id) ?? []).map((p) => p.photo)
          await backend.deleteItem(item.id)
          await dropPhotos(photos)
        }, `Removed “${item.name}”`),
      ),
    choose: async (item, productId) => ok(await write(() => backend.chooseProduct(item.id, productId), productId ? 'Option chosen' : 'Choice cleared')),
    setBought: async (item, paid, on) => ok(await write(() => backend.setBought(item.id, paid, on), paid === null ? 'Marked as not bought' : `“${item.name}” marked as bought`)),
    addOption: async (itemId, input, photo) =>
      ok(
        await write(async () => {
          const path = await storePhoto(photo, null)
          try {
            await backend.addProduct(hid!, itemId, { ...input, photo: path })
          } catch (e) {
            await dropPhotos([path])
            throw e
          }
        }, `Added “${input.name}”`),
      ),
    updateOption: async (product, input, photo) =>
      ok(
        await write(async () => {
          const path = await storePhoto(photo, product.photo)
          try {
            await backend.updateProduct(product.id, { ...input, photo: path })
          } catch (e) {
            if (path !== product.photo) await dropPhotos([path])
            throw e
          }
          if (product.photo && path !== product.photo) await dropPhotos([product.photo])
        }, 'Option updated'),
      ),
    deleteOption: async (product) =>
      ok(
        await write(async () => {
          await backend.deleteProduct(product.id)
          await dropPhotos([product.photo])
        }, `Removed “${product.name}”`),
      ),
    saveMyWants: async (itemId, mustHave, niceToHave) => ok(await write(() => backend.saveWant(hid!, itemId, user!.id, mustHave, niceToHave), 'Notes saved')),

    importBatch: async (batch, images, onProgress) => {
      let skipped = 0
      const uploaded: string[] = []
      const r = await write(async () => {
        const products = [...batch.products]
        let done = 0
        onProgress?.(0, images.size)
        for (const [i, p] of products.entries()) {
          const url = images.get(p.id)
          if (!url) continue
          try {
            const res = await fetch(url)
            if (!res.ok) throw new Error(String(res.status))
            const path = await backend.uploadPhoto(RENOVATION_BUCKET, hid!, await compressPhoto(await res.blob()))
            uploaded.push(path)
            products[i] = { ...p, photo: path }
          } catch {
            skipped++
          }
          onProgress?.(++done, images.size)
        }
        try {
          await backend.importRenovation(hid!, { ...batch, products })
        } catch (e) {
          await dropPhotos(uploaded)
          throw e
        }
      }, 'Import finished')
      return r.ok ? { photosSkipped: skipped } : null
    },
  }

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}

export function useRenovation(): RenovationState {
  const c = useContext(Ctx)
  if (!c) throw new Error('RenovationProvider missing')
  return c
}
