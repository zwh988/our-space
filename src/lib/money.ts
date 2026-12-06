/** Money: whole cents, shown with a plain "$" (one currency). */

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
