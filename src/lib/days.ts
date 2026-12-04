/* Dates here are plain YYYY-MM-DD strings, calculated in UTC so time zones and DST can't shift them. */

function parts(iso: string): [number, number, number] {
  const [y, m, d] = iso.split('-').map(Number)
  return [y, m, d]
}

function iso(ms: number): string {
  return new Date(ms).toISOString().slice(0, 10)
}

/** The local calendar day (YYYY-MM-DD) of a timestamp such as `doneAt`. */
export function localDayOf(timestamp: string): string {
  const d = new Date(timestamp)
  return iso(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()))
}

export function addDaysISO(date: string, n: number): string {
  const [y, m, d] = parts(date)
  return iso(Date.UTC(y, m - 1, d + n))
}

/** Adds months, clamping to the end of a shorter month (31 Jan + 1 month = 28 Feb), like Postgres. */
export function addMonthsISO(date: string, n: number): string {
  const [y, m, d] = parts(date)
  const total = m - 1 + n
  const year = y + Math.floor(total / 12)
  const month = ((total % 12) + 12) % 12
  const lastDay = new Date(Date.UTC(year, month + 1, 0)).getUTCDate()
  return iso(Date.UTC(year, month, Math.min(d, lastDay)))
}

/** Whole days from `a` to `b` (positive when b is later). */
export function daysBetween(a: string, b: string): number {
  const [ay, am, ad] = parts(a)
  const [by, bm, bd] = parts(b)
  return Math.round((Date.UTC(by, bm - 1, bd) - Date.UTC(ay, am - 1, ad)) / 86400000)
}
