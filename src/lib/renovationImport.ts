import type { RenovationBatch, RenovationRoom } from './types'
import { parseMoney } from './renovation'

/**
 * Importing Rooms → Items → Products from spreadsheet CSVs (made for Airtable's "Download CSV").
 *
 * Airtable exports a link to another table as the linked records' names, comma-separated (a name that
 * contains a comma is quoted, CSV-style, inside the cell). Item names can repeat across rooms, so an
 * option is matched to its item through the Items table's own list of products first, and by the
 * option's item name only when that's unambiguous.
 */

export interface CsvTable {
  file: string
  headers: string[]
  rows: string[][]
}

export type TableKind = 'rooms' | 'items' | 'products'

/** Parses CSV text (RFC 4180: quoted fields, doubled quotes, line breaks inside quotes; BOM and CRLF tolerated). */
export function parseCsv(text: string): string[][] {
  const rows: string[][] = []
  let row: string[] = []
  let field = ''
  let quoted = false
  const s = text.replace(/^\uFEFF/, '')
  for (let i = 0; i < s.length; i++) {
    const c = s[i]
    if (quoted) {
      if (c === '"') {
        if (s[i + 1] === '"') {
          field += '"'
          i++
        } else quoted = false
      } else field += c
    } else if (c === '"' && field === '') quoted = true
    else if (c === ',') {
      row.push(field)
      field = ''
    } else if (c === '\n' || c === '\r') {
      if (c === '\r' && s[i + 1] === '\n') i++
      row.push(field)
      rows.push(row)
      row = []
      field = ''
    } else field += c
  }
  if (field !== '' || row.length) {
    row.push(field)
    rows.push(row)
  }
  return rows.filter((r) => r.some((f) => f.trim() !== ''))
}

export function toTable(file: string, text: string): CsvTable {
  const [headers = [], ...rows] = parseCsv(text)
  return { file, headers: headers.map((h) => h.trim()), rows }
}

/** The names in a linked-records cell: `A,B,"C, with a comma"`. */
export function splitLinks(cell: string | undefined): string[] {
  if (!cell?.trim()) return []
  return (parseCsv(cell)[0] ?? []).map((s) => s.trim()).filter(Boolean)
}

/** The first image URL in an attachment cell: `photo.png (https://…), other.jpg (https://…)`, or a bare URL. */
export function firstImageUrl(cell: string | undefined): string | null {
  if (!cell) return null
  const m = /\((https?:\/\/[^)\s]+)\)/.exec(cell) ?? /^(https?:\/\/\S+)$/.exec(cell.trim())
  return m ? m[1] : null
}

/** Which table a file holds, from its name or first column. */
export function guessKind(t: CsvTable): TableKind | null {
  const probe = `${t.file} ${t.headers[0] ?? ''}`.toLowerCase()
  if (/room/.test(t.file.toLowerCase())) return 'rooms'
  if (/item/.test(t.file.toLowerCase())) return 'items'
  if (/product|option/.test(t.file.toLowerCase())) return 'products'
  if (/room/.test(probe)) return 'rooms'
  if (/item/.test(probe)) return 'items'
  if (/product|option/.test(probe)) return 'products'
  return null
}

/* ---- Column mapping ---- */

export const FIELDS = {
  rooms: [
    { key: 'name', label: 'Room name', re: /^(room|name)$/i },
    { key: 'budget', label: 'Budget', re: /budget/i },
    { key: 'items', label: 'Its items (links)', re: /item|product/i },
  ],
  items: [
    { key: 'name', label: 'Item name', re: /^(item|name)$/i },
    { key: 'room', label: 'Room (link)', re: /^rooms?$/i },
    { key: 'budget', label: 'Budget', re: /budget/i },
    { key: 'notes', label: 'Notes', re: /^notes?$/i },
    { key: 'products', label: 'Its options (links)', re: /product|option/i },
  ],
  products: [
    { key: 'name', label: 'Option name', re: /^(product|option|name)$/i },
    { key: 'item', label: 'Item (link)', re: /^items?$/i },
    { key: 'price', label: 'Price', re: /^(price|cost)/i },
    { key: 'link', label: 'Web link', re: /url|link|website/i },
    { key: 'dimensions', label: 'Dimensions', re: /dimension|size/i },
    { key: 'notes', label: 'Notes', re: /^notes?$/i },
    { key: 'image', label: 'Photo', re: /image|photo|attachment|picture/i },
  ],
} as const

export type FieldKey<K extends TableKind> = (typeof FIELDS)[K][number]['key']
/** Column index per field; -1 = not imported. */
export type Mapping = { [K in TableKind]: Record<string, number> }

/** "Non-negotiable [Sam]" → a must-have column for Sam; "Wishlist [Sam]" → nice-to-have. */
export interface PersonColumn {
  index: number
  header: string
  person: string
  kind: 'must' | 'nice'
}

export function personColumns(items: CsvTable | undefined): PersonColumn[] {
  if (!items) return []
  const out: PersonColumn[] = []
  items.headers.forEach((h, index) => {
    const m = /^(.*?)\s*\[(.+?)\]\s*$/.exec(h)
    if (!m) return
    const kind = /non.?negotiable|must|need|require/i.test(m[1]) ? 'must' : /wish|nice|want|like/i.test(m[1]) ? 'nice' : null
    if (kind) out.push({ index, header: h, person: m[2].trim(), kind })
  })
  return out
}

/** A first guess at which column holds each field (the first column is the name when nothing else fits). */
export function guessMapping(tables: Partial<Record<TableKind, CsvTable>>): Mapping {
  const out = { rooms: {}, items: {}, products: {} } as Mapping
  for (const kind of ['rooms', 'items', 'products'] as const) {
    const t = tables[kind]
    const taken = new Set(personColumns(kind === 'items' ? t : undefined).map((p) => p.index))
    for (const f of FIELDS[kind]) {
      let i = t ? t.headers.findIndex((h, j) => !taken.has(j) && f.re.test(h)) : -1
      if (i < 0 && f.key === 'name' && t?.headers.length) i = 0
      if (i >= 0) taken.add(i)
      out[kind][f.key] = i
    }
  }
  return out
}

/* ---- Building the batch ---- */

export interface ImportPlan {
  batch: RenovationBatch
  /** Option id → the photo URL to fetch. */
  images: Map<string, string>
  /** Rooms that already exist in Our Space and are added to. */
  reusedRooms: string[]
  warnings: string[]
}

const LIMITS = { room: 80, item: 120, product: 200, notes: 2000, dimensions: 100, link: 1000, want: 2000 }

const clip = (s: string, n: number) => (s.length > n ? s.slice(0, n - 1) + '…' : s)
const key = (s: string) => s.trim().toLowerCase()

/**
 * Turns the three tables into rows to add. `people` maps a person name in brackets ("Sam") to a user id
 * (missing or empty = skip those columns). Rooms already in Our Space (same name, any case) are reused.
 */
export function buildPlan(opts: {
  tables: Partial<Record<TableKind, CsvTable>>
  mapping: Mapping
  people: Record<string, string>
  existingRooms: RenovationRoom[]
  newId?: () => string
}): ImportPlan {
  const { tables, mapping, people, existingRooms } = opts
  const newId = opts.newId ?? (() => crypto.randomUUID())
  const warnings: string[] = []
  const batch: RenovationBatch = { rooms: [], items: [], products: [], wants: [] }
  const images = new Map<string, string>()
  const reusedRooms: string[] = []
  const col = (kind: TableKind, row: string[], field: string) => {
    const i = mapping[kind][field] ?? -1
    return i >= 0 ? (row[i] ?? '').trim() : ''
  }
  const money = (text: string, what: string) => {
    const v = parseMoney(text)
    if (v !== null && Number.isNaN(v)) {
      warnings.push(`${what}: “${text}” isn’t an amount, so it was left out.`)
      return null
    }
    return v
  }

  // Rooms, by name.
  const roomId = new Map<string, string>()
  for (const r of existingRooms) roomId.set(key(r.name), r.id)
  let position = existingRooms.reduce((n, r) => Math.max(n, r.position + 1), 0)
  const usedExisting = new Set<string>()
  const addRoom = (name: string, budgetCents: number | null) => {
    const k = key(name)
    const found = roomId.get(k)
    if (found) {
      if (existingRooms.some((r) => r.id === found) && !usedExisting.has(found)) {
        usedExisting.add(found)
        reusedRooms.push(name)
      } else if (!existingRooms.some((r) => r.id === found) && budgetCents !== null) {
        warnings.push(`Room “${name}” is listed twice; the first one was kept.`)
      }
      return found
    }
    const id = newId()
    roomId.set(k, id)
    batch.rooms.push({ id, name: clip(name, LIMITS.room), budgetCents, position: position++ })
    return id
  }
  // A room's own list of items, for items that don't name their room.
  const roomOfItemName = new Map<string, string[]>()
  for (const row of tables.rooms?.rows ?? []) {
    const name = col('rooms', row, 'name')
    if (!name) continue
    const id = addRoom(name, money(col('rooms', row, 'budget'), `Room “${name}”`))
    for (const item of splitLinks(col('rooms', row, 'items'))) roomOfItemName.set(key(item), [...(roomOfItemName.get(key(item)) ?? []), id])
  }

  // Items.
  const persons = personColumns(tables.items)
  const itemsByName = new Map<string, string[]>()
  const itemsListing = new Map<string, string[]>() // option name → items that list it
  const itemLabel = new Map<string, string>()
  for (const row of tables.items?.rows ?? []) {
    const name = col('items', row, 'name')
    if (!name) continue
    const roomLinks = splitLinks(col('items', row, 'room'))
    let room: string
    if (roomLinks.length) {
      if (roomLinks.length > 1) warnings.push(`Item “${name}” is linked to ${roomLinks.length} rooms; it was put in “${roomLinks[0]}”.`)
      room = addRoom(roomLinks[0], null)
    } else {
      const listed = roomOfItemName.get(key(name)) ?? []
      if (listed.length === 1) room = listed[0]
      else {
        room = addRoom('Other', null)
        warnings.push(`Item “${name}” has no room, so it was put in “Other”.`)
      }
    }
    const id = newId()
    batch.items.push({
      id,
      roomId: room,
      name: clip(name, LIMITS.item),
      budgetCents: money(col('items', row, 'budget'), `Item “${name}”`),
      notes: clip(col('items', row, 'notes'), LIMITS.notes) || null,
    })
    itemsByName.set(key(name), [...(itemsByName.get(key(name)) ?? []), id])
    const roomName = batch.rooms.find((r) => r.id === room)?.name ?? existingRooms.find((r) => r.id === room)?.name
    itemLabel.set(id, `${name}${roomName ? ` (${roomName})` : ''}`)
    for (const p of splitLinks(col('items', row, 'products'))) itemsListing.set(key(p), [...(itemsListing.get(key(p)) ?? []), id])

    // Each person's must-haves and nice-to-haves (several columns of one kind are joined).
    const byUser = new Map<string, { must: string[]; nice: string[] }>()
    for (const pc of persons) {
      const userId = people[pc.person]
      const text = (row[pc.index] ?? '').trim()
      if (!userId || !text) continue
      const w = byUser.get(userId) ?? { must: [], nice: [] }
      w[pc.kind].push(text)
      byUser.set(userId, w)
    }
    for (const [userId, w] of byUser) {
      batch.wants.push({
        itemId: id,
        userId,
        mustHave: clip(w.must.join('\n'), LIMITS.want) || null,
        niceToHave: clip(w.nice.join('\n'), LIMITS.want) || null,
      })
    }
  }

  // Options (products).
  for (const row of tables.products?.rows ?? []) {
    const name = col('products', row, 'name')
    if (!name) continue
    const listed = itemsListing.get(key(name)) ?? []
    const named = splitLinks(col('products', row, 'item')).flatMap((n) => itemsByName.get(key(n)) ?? [])
    let targets: string[]
    if (listed.length && named.length) {
      const both = listed.filter((i) => named.includes(i))
      targets = both.length ? both : listed
    } else if (listed.length) targets = listed
    else if (named.length === 1) targets = named
    else if (named.length > 1) {
      warnings.push(`Option “${name}” left out: more than one item is called “${col('products', row, 'item')}”. Add it by hand.`)
      continue
    } else {
      const itemName = col('products', row, 'item')
      warnings.push(itemName ? `Option “${name}” left out: no item called “${itemName}”.` : `Option “${name}” left out: it isn’t linked to an item.`)
      continue
    }
    if (targets.length > 1) warnings.push(`Option “${name}” is linked to ${targets.length} items, so it was added to each: ${targets.map((t) => itemLabel.get(t)).join(', ')}.`)

    let link: string | null = col('products', row, 'link') || null
    if (link && (!/^https?:\/\//i.test(link) || link.length > LIMITS.link)) {
      warnings.push(`Option “${name}”: the web link was left out (it must start with http:// or https:// and be under ${LIMITS.link} characters).`)
      link = null
    }
    const price = money(col('products', row, 'price'), `Option “${name}”`)
    const image = mapping.products.image >= 0 ? firstImageUrl(row[mapping.products.image]) : null
    for (const itemId of targets) {
      const id = newId()
      batch.products.push({
        id,
        itemId,
        name: clip(name, LIMITS.product),
        priceCents: price,
        link,
        dimensions: clip(col('products', row, 'dimensions'), LIMITS.dimensions) || null,
        notes: clip(col('products', row, 'notes'), LIMITS.notes) || null,
        photo: null,
      })
      if (image) images.set(id, image)
    }
  }

  return { batch, images, reusedRooms, warnings }
}
