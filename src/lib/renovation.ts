import type { RenovationData, RenovationItem, RenovationProduct, RenovationRoom } from './types'

/* ---- Money (whole cents) ---- */

const whole = new Intl.NumberFormat(undefined, { maximumFractionDigits: 0 })
const exact = new Intl.NumberFormat(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })

/** "$1,299" or "$1,299.50"; negative amounts as "−$73". */
export function formatMoney(cents: number): string {
  const abs = Math.abs(cents)
  const text = abs % 100 === 0 ? whole.format(abs / 100) : exact.format(abs / 100)
  return `${cents < 0 ? '−' : ''}$${text}`
}

/**
 * Reads an amount someone typed or a spreadsheet exported: "1299", "1,299.50", "$1 299", "S$ 75".
 * Returns whole cents, null for an empty value, or NaN when it isn't an amount.
 */
export function parseMoney(text: string | null | undefined): number | null {
  const t = (text ?? '').trim()
  if (!t) return null
  const cleaned = t.replace(/^[A-Za-z]{0,3}\s*\$|\$|[\s,']/g, '')
  if (!/^\d+(\.\d{1,2})?$|^\.\d{1,2}$/.test(cleaned)) return NaN
  return Math.round(Number(cleaned) * 100)
}

/** The value for a money input: "1299" or "1299.50". */
export const moneyInput = (cents: number | null) => (cents === null ? '' : cents % 100 === 0 ? String(cents / 100) : (cents / 100).toFixed(2))

/* ---- Items ---- */

export type ItemStatus = 'open' | 'chosen' | 'bought'

export const STATUS_LABEL: Record<ItemStatus, string> = { open: 'To decide', chosen: 'Chosen', bought: 'Bought' }

export function itemStatus(item: RenovationItem): ItemStatus {
  if (item.paidCents !== null) return 'bought'
  if (item.chosenProductId) return 'chosen'
  return 'open'
}

/**
 * What an item is expected to cost: what was paid, else the chosen option's price, else its budget.
 * null when none of those is known.
 */
export function itemPlanned(item: RenovationItem, chosen: RenovationProduct | undefined): number | null {
  if (item.paidCents !== null) return item.paidCents
  if (chosen?.priceCents != null) return chosen.priceCents
  return item.budgetCents
}

/** How far an option's price is from its item's budget: positive = over. null when either is unknown. */
export function priceVsBudget(product: RenovationProduct, item: RenovationItem): number | null {
  if (product.priceCents === null || item.budgetCents === null) return null
  return product.priceCents - item.budgetCents
}

/** "$699 over budget" / "$73 under budget" / "On budget". */
export function varianceLabel(diff: number): string {
  if (diff === 0) return 'On budget'
  return `${formatMoney(Math.abs(diff))} ${diff > 0 ? 'over' : 'under'} budget`
}

/* ---- Totals ---- */

export interface Totals {
  /** The room's own budget (or the sum of the rooms' budgets for the whole home). */
  budget: number
  /** Expected cost of everything (see itemPlanned). */
  planned: number
  /** Paid so far. */
  spent: number
  items: number
  bought: number
  /** Items with no amount at all (no budget, no chosen price, not bought). */
  unpriced: number
}

export function totalsFor(items: RenovationItem[], productById: Map<string, RenovationProduct>, budget: number): Totals {
  const t: Totals = { budget, planned: 0, spent: 0, items: items.length, bought: 0, unpriced: 0 }
  for (const i of items) {
    const p = itemPlanned(i, i.chosenProductId ? productById.get(i.chosenProductId) : undefined)
    if (p === null) t.unpriced++
    else t.planned += p
    if (i.paidCents !== null) {
      t.spent += i.paidCents
      t.bought++
    }
  }
  return t
}

/** Totals per room, and for the whole home. */
export function renovationTotals(data: RenovationData): { byRoom: Map<string, Totals>; all: Totals } {
  const productById = new Map(data.products.map((p) => [p.id, p]))
  const itemsByRoom = new Map<string, RenovationItem[]>()
  for (const i of data.items) itemsByRoom.set(i.roomId, [...(itemsByRoom.get(i.roomId) ?? []), i])
  const byRoom = new Map(data.rooms.map((r) => [r.id, totalsFor(itemsByRoom.get(r.id) ?? [], productById, r.budgetCents ?? 0)]))
  const all = totalsFor(data.items, productById, data.rooms.reduce((n, r) => n + (r.budgetCents ?? 0), 0))
  return { byRoom, all }
}

/** Rooms in their saved order, then by name. */
export const compareRooms = (a: RenovationRoom, b: RenovationRoom) => a.position - b.position || a.name.localeCompare(b.name)
